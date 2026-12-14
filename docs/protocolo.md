# Protocolo cliente-servidor

Referência do protocolo da Fase 3 (ADR-0005 e ADR-0006), com os bots da Fase 5 (ADR-0008). Os schemas Zod de
`@foragido/contracts` são a fonte da verdade, e este documento os resume. O servidor valida tudo
que entra e tudo que sai.

## Fluxo

1. **Criar ou entrar na sala** (HTTP). A resposta traz `roomCode`, `playerId` e `token`. O cliente
   guarda o token: é a sessão do jogador.
2. **Conectar no tempo real:** `io(url, { auth: { token } })`. Token ausente ou inválido recebe
   `connect_error` com a mensagem `unauthorized`.
3. **Ao conectar,** o jogador aparece como presente e recebe `room:state`. Se a partida já
   começou, recebe também `game:state` com a visão atual (`events: []`).
4. **No lobby,** cada jogador escolhe o papel, e o anfitrião configura a partida, adiciona ou
   tira bots e inicia.
5. **Na partida,** cada lance vai em `game:move`. A cada mudança, todos recebem `game:state` com a
   visão do próprio papel e os eventos novos. Na vez de uma peça de bot, o próprio servidor joga,
   depois de um pequeno atraso (`FORAGIDO_BOT_DELAY_MS`, 1 s por padrão), e os jogadores recebem o
   lance como qualquer outro.
6. **Reconexão:** é só conectar de novo com o mesmo token. O jogador recebe o estado atual, e os
   outros veem que ele voltou. Com várias abas abertas, o jogador só é dado como ausente quando a
   última fecha.

## HTTP

| Rota                        | Corpo                    | Resposta                                        |
| --------------------------- | ------------------------ | ----------------------------------------------- |
| `GET /health`               | —                        | `{ status: "ok" }`                              |
| `GET /maps`                 | —                        | `[{ id, name, stations }]`, as cidades jogáveis |
| `GET /maps/:id`             | —                        | o `map.json` da cidade (ver `docs/mapas.md`)    |
| `GET /maps/:id/background`  | —                        | a imagem de fundo                               |
| `POST /rooms`               | `{ nickname, settings }` | `201 { roomCode, playerId, token }`             |
| `POST /rooms/:code/players` | `{ nickname }`           | `201 { roomCode, playerId, token }`             |

- `settings` é `{ mapId, detectives, police }`: o mapa, de 2 a 5 detetives e de 0 a 3 policiais.
- `nickname` perde os espaços das pontas e tem de 1 a 20 caracteres.
- Os erros vêm como `{ error: { code, detail? } }`, com estes status:

  | Status | Quando                                                                                         |
  | ------ | ---------------------------------------------------------------------------------------------- |
  | 400    | corpo fora do contrato (`bad-request`)                                                         |
  | 404    | sala ou mapa inexistente                                                                       |
  | 409    | conflito: `nickname-taken`, `room-full`, `room-not-in-lobby`                                   |
  | 422    | regra recusada, por exemplo `invalid-nickname` e `invalid-settings` (com o motivo em `detail`) |

## Tempo real (Socket.IO)

### Pedidos do cliente

Todo pedido leva um payload e recebe um _ack_: `{ ok: true }` ou `{ ok: false, error: { code,
detail? } }`.

| Evento                 | Payload                                       | Quem                       |
| ---------------------- | --------------------------------------------- | -------------------------- |
| `room:choose-role`     | `{ role: "fugitive" \| "detective" \| null }` | qualquer jogador, no lobby |
| `room:update-settings` | `{ mapId, detectives, police }`               | o anfitrião, no lobby      |
| `room:add-bot`         | `{ role, difficulty }`                        | o anfitrião, no lobby      |
| `room:remove-bot`      | `{ playerId }`                                | o anfitrião, no lobby      |
| `room:start`           | `{}`                                          | o anfitrião, no lobby      |
| `game:move`            | um lance (abaixo)                             | quem controla a peça       |

Um bot entra com papel (`"fugitive"` ou `"detective"`) e dificuldade (`"easy"`, `"medium"` ou
`"hard"`), ocupa uma vaga como um jogador e se chama "Bot N". Ele não tem sessão nem conexão, e por
isso não segura a sala viva. Só um bot pode ser tirado pelo `room:remove-bot`.

Os lances são os comandos de jogada do domínio, com `move = { to, ticket }`:

- `{ type: "MoveFugitive", move }`;
- `{ type: "DoubleMoveFugitive", first, second }`;
- `{ type: "MoveDetective", detectiveId, move }`, em que `detectiveId` é uma peça do jogador
  (`detective-1`, `police-1`…).

### Mensagens do servidor

- **`room:state`:** a sala inteira, que é pública: `code`, `hostId`, `settings`, `status` (`lobby`,
  `playing` ou `finished`), `players` (`id`, `nickname`, `role`, `connected` e `bot`, que é a dificuldade de um bot ou
  `null` para uma pessoa) e `assignment`, que
  diz quem controla cada peça depois do início.
- **`game:state`:** `{ version, view, events }`.
  - `version` é o número de eventos da partida.
  - `events` são os eventos desde a última mensagem que este socket recebeu, já projetados para o
    papel.
  - `view` é a visão do papel. Nas duas visões vêm `status`, `round`, `turn`, `pieces` (estação,
    bilhetes e controlador de cada perseguidor), `log` (o diário, com as aparições), `result` e
    `controlledPieces`.
  - **`FugitiveView`** (`role: "fugitive"`): traz também `fugitive.station` e `fugitive.path`, o
    trajeto desde o início.
  - **`DetectiveView`** (`role: "detective"`): **não traz a estação do fugitivo**. O
    `fugitive.path` é `null` até o fim da partida, quando o trajeto é revelado a todos.
  - Para os detetives, o `GameStarted` vem sem `fugitiveStation` e o `FugitiveMoved` vem sem `to`.
  - Bilhetes ilimitados (policiais) vêm como `"unlimited"`.

## Códigos de erro

| Grupo     | Códigos                                                                                                                                                                                                                                                                                                                                                                                     |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Protocolo | `bad-request`, `unauthorized`, `internal`                                                                                                                                                                                                                                                                                                                                                   |
| Sala      | `room-not-found`, `invalid-session`, `map-not-found`, `invalid-nickname`, `nickname-taken`, `room-full`, `room-not-in-lobby`, `player-not-in-room`, `not-host`, `not-ready` (detalhe `no-fugitive`, `player-without-role` ou `no-detective`), `role-unavailable` (detalhe: o papel), `invalid-settings` (detalhe `map`, `detectives` ou `police`), `not-a-bot`, `not-enough-start-stations` |
| Partida   | `no-game`, `not-your-piece`, `not-your-turn`, `illegal-move` (detalhe `no-connection`, `wrong-ticket`, `station-occupied` ou `no-ticket`), `double-move-unavailable` (detalhe `no-cards` ou `round-limit`), `game-over`, `game-not-started`, `game-already-started`, `invalid-rules`, `invalid-setup`, `conflict`                                                                           |

O texto mostrado ao jogador fica no cliente, para a i18n.
