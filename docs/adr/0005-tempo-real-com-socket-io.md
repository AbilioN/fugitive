# ADR-0005: Tempo real com Socket.IO e protocolo validado por Zod

- **Status:** aceito
- **Data:** 2026-12-14

## Contexto

O ADR-0001 deixou para a Fase 3 a escolha do transporte em tempo real: Socket.IO ou `ws` com um
protocolo próprio. O jogo precisa de salas, reconexão depois de uma queda e respostas aos pedidos
do jogador (lance aceito ou recusado, e por quê). Ao mesmo tempo, nenhuma mensagem pode levar a
posição oculta do fugitivo a um detetive.

## Decisão

1. **Socket.IO** no mesmo servidor HTTP do Fastify, em `/socket.io/`. O cliente
   `socket.io-client` traz reconexão automática com backoff, e os _acks_ dão uma resposta para cada
   pedido. A recuperação de estado do próprio Socket.IO fica desligada: o servidor reenvia o
   estado.
2. **Criar e entrar na sala usam HTTP** (`POST /rooms` e `POST /rooms/:code/players`). São pedido e
   resposta, e a resposta leva o **token da sessão**. O tempo real se autentica com esse token no
   handshake (`io(url, { auth: { token } })`). Na reconexão automática, o cliente reenvia o mesmo
   `auth`.
3. **O protocolo vive em `@foragido/contracts`**, como schemas Zod:
   - os pedidos do cliente são `room:choose-role`, `room:update-settings`, `room:start` e
     `game:move`, cada um com um payload e um _ack_ (`{ ok: true }` ou `{ ok: false, error }`);
   - o servidor envia `room:state` (a sala) e `game:state` (a visão do papel, a versão e os
     eventos novos).

   As interfaces `ClientToServerEvents` e `ServerToClientEvents` tipam o Socket.IO nos dois lados.
   A referência completa está em [`docs/protocolo.md`](../protocolo.md).

4. **Tudo que entra é validado.** O servidor trata os pedidos como `unknown` e os valida com Zod.
   Um payload fora do contrato recebe `bad-request`, e um pedido sem _ack_ não derruba a conexão.
   O `maxHttpBufferSize` é de 16 KiB.
5. **Tudo que sai também é validado, pelo schema estrito do papel.** Os schemas usam
   `z.strictObject`, então um campo a mais faz a validação falhar, e a `DetectiveView` recusa o
   trajeto do fugitivo antes do fim da partida.
   - O papel usado na validação vem da sala (`assignment`), e não da própria mensagem. Se uma
     projeção errar e montar a visão do fugitivo para um detetive, a mensagem é barrada e
     registrada no log.
   - Os outros jogadores da sala continuam recebendo as mensagens deles.
6. **A cada mudança, cada socket recebe um snapshot do seu jogador.** As entregas de uma sala
   seguem em fila, na ordem das notificações, e cada socket guarda a versão da partida que já
   recebeu. Assim, os eventos novos de cada mensagem não se repetem nem pulam.

## Consequências

- A reconexão é simples: o socket volta com o mesmo token e recebe a sala e a visão atual.
- Os testes de contrato usam um servidor de verdade numa porta efêmera e o `socket.io-client`, e
  gravam todos os eventos e _acks_ que cada cliente recebe.
- O teste de vazamento compara byte a byte o que os detetives recebem em duas partidas que só
  diferem no trajeto secreto. Foi conferido que ele falha se a projeção vazar o destino do
  fugitivo, ou se a posição dele vazar por um campo que o schema aceita.
- O cliente da Fase 4 depende do `socket.io-client`, e o protocolo fica acoplado ao Socket.IO.
  Trocar de transporte exigiria refazer os adapters do servidor e do cliente, mas não os casos de
  uso nem os contratos.
- A fila por sala e a trava por sala da aplicação valem para **um processo só**. Escalar para
  vários processos exige um adapter do Socket.IO (Redis, por exemplo) e travas no banco.
