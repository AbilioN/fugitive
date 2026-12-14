# ADR-0007: Cliente web

- **Status:** aceito
- **Data:** 2026-12-14

## Contexto

A Fase 4 entrega o jogo jogável no navegador: lobby, tabuleiro com pan e zoom, destaque dos lances
válidos, diário, bilhetes e fim de jogo. O servidor é autoritativo e manda projeções por papel
(ADR-0006). O cliente precisa mostrar só o que recebe, pré-visualizar os lances sem duplicar regra
e sobreviver a quedas de conexão e a recarregar a página. Dá para jogar em duas abas do mesmo
navegador, e o E2E do fluxo feliz depende disso.

## Decisão

### Camadas do `apps/web`

O cliente segue a mesma divisão do resto do projeto: lógica pura e testável, adapters para o
mundo de fora e componentes que só desenham.

- **Puro:**
  - `session/seats.ts`: as vagas do navegador;
  - `game/moves.ts`: lances possíveis a partir da _view_;
  - `board/geometry.ts`, `board/lines.ts` e `board/pan-zoom.ts`: geometria, linhas e
    enquadramento, que o tabuleiro e o editor compartilham;
  - `i18n/pt-BR.ts`: os textos de bilhetes, peças, erros e fim de jogo.
- **Adapters:**
  - `api/http.ts`: `createHttpApi(fetch)`;
  - `api/realtime.ts`: `connectSocket`, sobre o `socket.io-client`.

  Os dois validam toda resposta HTTP e toda mensagem do socket com os schemas de
  `@foragido/contracts`. Uma mensagem inválida é registrada no console e ignorada. O `map.json`
  passa pelo `loadMap` do map-tools. Os erros viram `Result` com o código do contrato, mais
  `network` e `bad-response`.

- **Estado:** a store Pinia `useRoomStore` (`stores/room.ts`). Ela guarda a vaga, a conexão, a
  sala, a partida, a cidade carregada e o lance em andamento.
- **Injeção:** as dependências (`HttpApi`, `Connect` e `Seats`) entram por
  `app.provide(SERVICES, …)`. Os testes usam os fakes de `src/testing/`.
- **Fronteira:** o ESLint proíbe o web de importar `@foragido/application`, que é lógica de
  servidor. Isso se soma à proibição do `@foragido/map-tools/node`.

### Sessão por aba, com retomada

Cada aba é um jogador.

- O `sessionStorage` guarda a vaga da aba (`foragido:seat:<CÓDIGO>`): recarregar a página volta
  para a mesma vaga.
- O `localStorage` guarda a última vaga de cada sala neste navegador. Uma aba nova que abre o link
  da sala oferece "Continuar como Ana" em vez de criar um jogador novo.
- Se o servidor recusar o token (`unauthorized`), a vaga é esquecida e a tela explica por quê.

### Pré-visualização dos lances com o domínio

O domínio passa a exportar `reachableMoves(graph, mover)`, o núcleo do `legalMoves`. O `mover` é
`{ station, wallet, isFugitive, blocked }`, e o `legalMoves` delega para ele. O cliente monta o
`mover` a partir da _view_, sem fabricar um `ActiveGame`, e a regra continua num lugar só. O
servidor revalida tudo.

- **Lance = estação + bilhete.** As estações alcançáveis ganham anéis nas cores dos transportes.
  Tocar numa delas abre a escolha do bilhete, e escolher o bilhete envia o lance.
- **Movimento duplo:** um botão liga o modo, e o 1º lance fica guardado na store. O 2º lance acende
  a partir do destino do 1º, já sem o bilhete gasto. Ao fim, o cliente envia um só
  `DoubleMoveFugitive`.
- **Marcadores:** o fugitivo vê a própria posição. Os detetives veem a última aparição, como um
  "?" com o número da rodada.

### Tabuleiro

O tabuleiro é um SVG com o `viewBox` como enquadramento.

- **Pan e zoom:** com o mouse (arrastar e roda), com o toque (arrastar e pinça) e com o teclado
  (setas, `+`, `-` e `0` para enquadrar).
- **Acessibilidade:** as estações alcançáveis são botões com `aria-label` e respondem a
  Enter/Espaço, e `Esc` cancela o lance.

### E2E

O Playwright (`playwright.config.ts`, `e2e/`) sobe o servidor na porta 4100 e o Vite na 5180, em
portas próprias para não atrapalhar um `pnpm dev`. O fluxo feliz usa duas abas do mesmo contexto:

1. Ana cria a sala, e Bia entra pelo link de convite;
2. as duas jogam até a aparição da rodada 3;
3. o teste confere que antes da aparição a aba dos detetives não tinha marcador do fugitivo, e
   que depois ela mostra a aparição na estação certa, no mapa e no diário.

O E2E roda num job próprio da CI (`pnpm test:e2e`), fora do `pnpm verify`.

## Consequências

- **O que fica mais fácil:**
  - a lógica do cliente se testa sem navegador, com happy-dom e fakes;
  - uma regra nova de movimento vale no cliente e no servidor de uma vez;
  - dá para jogar com duas abas do mesmo navegador, o que facilita testar à mão.
- **O que fica mais difícil:**
  - quem fecha a aba e abre outra precisa clicar em "Continuar como…";
  - os testes de componente no happy-dom perdem, raramente, um evento de interação quando a suíte
    roda inteira em paralelo. Por isso o projeto web tem `retry: 2`. Uma falha de verdade é
    determinística e continua falhando.
- **Em aberto:**
  - em produção, o servidor ainda não serve o build do web: hoje é só o proxy do Vite;
  - um jogador desconectado ainda trava a vez (o timer é da Fase 6);
  - hot-seat, assistente de dedução, replay, i18n em inglês e acessibilidade completa ficam para a
    Fase 6.
