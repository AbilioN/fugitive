# Foragido

Jogo web de perseguição com movimento oculto num mapa urbano. Um jogador é o **fugitivo**, que se
move às escondidas, e de 2 a 5 **detetives** cooperam para encurralá-lo. O jogo é orientado a
mapas: uma cidade é só um pacote de dados em `maps/`, e a primeira é o Rio de Janeiro.

**Fonte da verdade:** `docs/regras.md`, `docs/mapas.md`, `docs/protocolo.md`, `docs/melhorias.md`,
`docs/equilibrio/` e `docs/adr/`. O
arquivo `PROMPT-interpol-web.md` é o spec original, mantido só como registro histórico. Quando ele
divergir de `docs/`, vale `docs/`.

## Originalidade (obrigatório)

- Nunca use "Interpol", "Scotland Yard", "Grow" ou "Mister X" em código, UI, docs ou commits. O
  papel se chama **fugitivo** (`Fugitive`).
- Toda a arte é original. Não reaproveite o tabuleiro clássico: nem a lista de estações de início,
  nem a paleta amarelo/verde/vermelho/preto, nem a identidade visual.
- Mapas derivados do OpenStreetMap levam "© OpenStreetMap contributors" no `ATTRIBUTION.md` da
  cidade e no rodapé do jogo.

## Comandos

Ambiente: Node 24 (`.nvmrc`) e pnpm via corepack (versão fixada em `packageManager`).

| Comando                                     | O que faz                                                                                           |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `pnpm install`                              | instala tudo (scripts de instalação só para o que está em `allowBuilds`)                            |
| `pnpm dev`                                  | web (Vite, :5173) + servidor (Fastify, :4000) em paralelo                                           |
| `pnpm test` / `pnpm test:watch`             | Vitest em todos os projetos                                                                         |
| `pnpm test:coverage`                        | testes + cobertura (domain ≥ 95%, resto ≥ 80%)                                                      |
| `pnpm lint` / `pnpm format`                 | ESLint / Prettier                                                                                   |
| `pnpm typecheck`                            | `tsc`/`vue-tsc --noEmit` na raiz e em cada pacote                                                   |
| `pnpm map:check <cidade\|pasta\|--all>`     | valida pacotes de cidade: erros, avisos e métricas (sai com 1 se houver erro)                       |
| `pnpm sim --map <cidade> [opções]`          | simula partidas entre bots e mede a taxa de vitória do fugitivo (`--report`, `--matrix`, `--seed`)  |
| `pnpm verify`                               | lint + format:check + typecheck + test:coverage + build + `map:check --all` (**é o que a CI roda**) |
| `pnpm test:e2e`                             | Playwright: sobe servidor (:4100) e web (:5180) e joga o fluxo feliz (job próprio na CI)            |
| `pnpm --filter @foragido/<pacote> <script>` | roda um script de um pacote só                                                                      |

Antes de dizer que algo está pronto, rode `pnpm verify`.

## Arquitetura (ADR-0001 e ADR-0002)

```
apps/web          Vue 3 + Pinia + Vue Router (apresentação). Editor de mapas = rota /editor (dev)
apps/server       Fastify (HTTP) + Socket.IO (tempo real): adapters de entrada/saída e repositórios
packages/domain   regras puras (Gameplay + Lobby): zero dependência de framework, I/O ou relógio
packages/application  casos de uso, ports e projeções por papel
packages/contracts    protocolo HTTP + Socket.IO (schemas Zod estritos + tipos)
packages/map-tools    esquema, validador, métricas e loader de mapa (entrada pura) + disco/catálogo/CLI (`/node`)
packages/bots         bots do fugitivo e dos detetives (puros) + simulador e CLI `pnpm sim` (`src/node/`)
maps/             pacotes de cidade (map.json + background); maps/__fixtures__ = mapas de teste
tools/rio-art     gerador Python dos fundos do Rio (fora do monorepo, do `pnpm verify` e da CI)
```

- **Fronteiras garantidas pelo ESLint:**
  - o `domain` só aceita imports relativos;
  - a `application` aceita só `@foragido/domain` e `@foragido/bots` (ADR-0008);
  - o `bots` aceita só `@foragido/domain`, e só a pasta `src/node/` pode usar `node:` e o
    `@foragido/map-tools`;
  - o `contracts` aceita só `zod`;
  - o `map-tools` aceita `domain` e `zod`, e só a pasta `src/node/` pode usar `node:`;
  - o `web` não pode importar `@foragido/map-tools/node` nem `@foragido/application`.

  Não afrouxe essas regras sem um ADR.

- Os pacotes internos exportam o **TS-fonte** e não têm build. Os imports não levam extensão.
- A aleatoriedade e o tempo são **injetados** (ports), nunca `Math.random()` ou `Date.now()` no
  `domain`.
- O servidor é autoritativo e envia **projeções por papel**. A posição do fugitivo nunca vai para
  o cliente de um detetive. O cliente só pré-visualiza, e o servidor revalida.
- O TypeScript está fixado em `~6.0` no `catalog` do `pnpm-workspace.yaml`, porque o
  typescript-eslint ainda não suporta o TS 7.

## Mapas (ADR-0004, `docs/mapas.md`)

- Uma cidade é uma pasta `maps/<id>/` com `map.json` e a imagem de fundo (mais `README.md` e
  `ATTRIBUTION.md`): cidade nova não exige código.
- **Validação:** `validateMap` (esquema Zod estrito, depois erros, avisos e métricas) e `loadMap`
  (que gera o `CityGraph` do domínio) ficam em `@foragido/map-tools`. `loadMapDir` e
  `createFileMapCatalog` ficam em `@foragido/map-tools/node`.
- **Editor:** rota `/editor` (`apps/web/src/editor/`), registrada só com `import.meta.env.DEV`. A
  lógica fica em funções puras (`document.ts`, `history.ts`, `geometry.ts`) e na store Pinia, e os
  componentes só desenham.
- O domínio não depende do `map-tools`, por isso `domain/src/testing/tiny-city.ts` faz um cast. A
  validade do fixture é garantida pelos testes do `map-tools`.
- **Variantes por mapa (ADR-0010):** campos opcionais do `map.json`.
  - `rules`: sobrescreve parte de `GameRules`. Vira o `CityGraph.rules` (validado no
    `CityGraph.create`), e o `startGame` e o `simulateGame` usam `roomRules(settings, graph.rules)`.
  - `recommendedDetectives`: ao mudar os detetives, a Home e o lobby trocam o mapa pelo indicado
    (`apps/web/src/home/map-choice.ts`). O `GET /maps` leva `rounds` e `recommendedDetectives`.
  - `attribution`: o crédito no canto do tabuleiro. `drawingScale`: multiplica o `drawingUnit`.
  - O `exportMap` do editor preserva os quatro campos.
- **Rio (`docs/mapas.md` §6):** três mapas, `rio-centro-sul` (45 estações, 2 detetives),
  `rio-de-janeiro` (72, 3–4) e `grande-rio` (105, 5). Os fundos `background.webp` saem do gerador em
  `tools/rio-art/`, mas o `map.json` é a fonte da verdade do grafo. Os dados de base são do Data.Rio
  (ODbL) e do IBGE, com créditos no `ATTRIBUTION.md` e no `attribution`.

## Servidor e protocolo (ADR-0005 e ADR-0006, `docs/protocolo.md`, Fase 3)

- **Criar e entrar na sala usam HTTP** (`POST /rooms` e `POST /rooms/:code/players`), que devolve
  o token da sessão. O resto passa pelo **Socket.IO**, com o token no handshake (`auth.token`).
  Pedidos: `room:choose-role`, `room:update-settings`, `room:start` e `game:move`, cada um com ack.
  O servidor envia `room:state` e `game:state`.
- **A `application`** (`createApplication(deps)`) tem os casos de uso e os ports:
  - ports: `RoomRepository`, `GameRepository`, `SessionStore`, `MapCatalog`, `Clock`,
    `RandomSource`, `IdGenerator` e `EventPublisher`;
  - uma trava por sala (`keyedLock`) serializa as operações da mesma sala;
  - os erros formam a união `AppError`, e o servidor os converte em códigos do contrato
    (`apps/server/src/errors.ts`).
- **Projeções:** `projectGame` monta a `FugitiveView` ou a `DetectiveView`, e quem recebe qual é
  decidido pela sala (`assignment`). `projectEvents` remove o `fugitiveStation` e o `to` para os
  detetives, copiando campo a campo. O trajeto do fugitivo só é revelado no fim.
- **Hub de tempo real** (`apps/server/src/realtime/hub.ts`): as entregas de cada sala vão em fila.
  Antes de sair, toda mensagem passa pelo schema **estrito** do papel que a sala atribui ao
  jogador. Um campo novo numa visão exige o campo correspondente em
  `packages/contracts/src/views.ts`, e o teste `projections.contract.test.ts` confere isso.
- **Persistência em memória** (`apps/server/src/adapters/`). Salas sem conexão por 30 min são
  removidas por uma varredura periódica.
- `@foragido/application/testing` tem os fakes dos ports, o harness `anApplication()`,
  `scriptedRandom`/`drawValues` (sorteios controlados) e as suítes de contrato dos repositórios.
- Os testes de tempo real (`*.contract.test.ts`) sobem um servidor numa porta efêmera
  (`apps/server/src/testing/realtime.ts`). O teste de vazamento é
  `realtime/hidden-info.contract.test.ts`: duas partidas que só diferem no trajeto secreto têm de
  dar os mesmos bytes aos detetives.

## Cliente (`apps/web`, ADR-0007, Fase 4)

- **Rotas:** `/` (criar sala e entrar por código), `/sala/:code` (lobby → partida → fim, conforme
  o `room.status`) e `/editor` (só em desenvolvimento).
- **Puro e testado sem navegador:** `session/seats.ts`, `game/moves.ts`, `board/geometry.ts`,
  `board/lines.ts`, `board/pan-zoom.ts` e `i18n/pt-BR.ts` (todo texto de bilhete, peça, erro e
  fim de jogo).
- **Adapters:** `api/http.ts` (`createHttpApi`) e `api/realtime.ts` (`connectSocket`). Toda
  resposta e toda mensagem passam pelos schemas do `contracts`, e o `map.json` pelo `loadMap`. Os
  erros voltam como `Result` com o código do contrato.
- **Estado:** a store `useRoomStore` (`stores/room.ts`). As dependências entram por
  `app.provide(SERVICES, …)`, e os testes usam `installServices()`/`mountWithServices()` com os
  fakes de `src/testing/` (`fakeApi`, `fakeRealtime`, `memoryStorage`, `FakeSocket`, as views de
  exemplo e `openRoom`).
- **Sessão por aba, com retomada:** a vaga da aba fica no `sessionStorage`, e a última vaga da sala
  no `localStorage` (`foragido:seat:<CÓDIGO>`). `seats.offer` deixa uma vaga só no navegador, e a sala
  aberta com `?retomar` retoma essa vaga sozinha.
- **Partida rápida** (`src/dev/`, só em desenvolvimento, como o editor): `quickMatch` cria a sala,
  põe a Bia de fugitivo e a Ana de detetive pelo próprio protocolo, inicia e abre a aba do fugitivo
  com `?retomar` e `noopener`. O cartão entra na Home por `defineAsyncComponent` sob
  `import.meta.env.DEV` e some do build. O E2E é `e2e/quick-match.spec.ts`.
- **Prévia de lances:** `moveOptions` usa o `reachableMoves` do domínio a partir da _view_. O
  servidor revalida.
- Em desenvolvimento, o Vite faz proxy de `/rooms`, `/maps`, `/health` e `/socket.io` para
  `FORAGIDO_SERVER_URL` (padrão `http://127.0.0.1:4000`).
- O projeto de testes web tem `retry: 2`, porque o happy-dom perde, raramente, um evento com a
  suíte em paralelo.
- **E2E:** `e2e/happy-path.spec.ts` usa duas abas do mesmo contexto. O contrato de UI dele
  (rótulos, `data-testid`, `data-station` e `data-reachable`) é a interface que os componentes
  precisam manter.

## Bots e simulador (`packages/bots`, ADR-0008, Fase 5)

- **Ponto único:** `botCommand(graph, state, events, difficulty, random)` devolve o comando do bot
  da vez. O simulador e o servidor usam só ele.
- **O bot detetive não trapaceia:** ele só recebe o `detectiveKnowledge`, copiado campo a campo e
  sem a estação do fugitivo, com as posições possíveis calculadas pelo `possibleLocations` sobre
  os eventos públicos. O teste "não trapaceia" (`knowledge.test.ts` e `bot.test.ts`) compara duas
  partidas que só diferem no trajeto secreto.
- **Notas:** `fugitiveOptions` (alcance dos detetives, distância, incerteza, mobilidade e o custo
  do preto e do duplo) e `detectiveOptions` (chance de captura, cerco, proximidade, custo do
  bilhete e não ficar preso). As distâncias vêm do `detectiveDistances` (BFS, em cache por
  grafo).
- **Dificuldade** (`choose`): o difícil joga o melhor lance; o médio sorteia entre os 3 melhores
  (pesos 3, 2 e 1); o fácil joga um lance qualquer metade das vezes e, no fugitivo, evita o preto e
  o duplo.
- **Simulador:** `simulateGame` e `runSimulation` (com semente: `seededRandom`, mulberry32), e
  `markdownReport` (Wilson 95% e o alvo de 40–55%, com as regras e os detetives indicados do mapa).
  A CLI é `runSim` em `src/node/cli.ts`, e o `--map` aceita o id, um começo de id que só uma cidade
  tem, ou uma pasta. Há um relatório por mapa em `docs/equilibrio/<id>.md`
  (`pnpm sim --map <id> --games 1000 --matrix --report docs/equilibrio/<id>.md`). A seção
  "## Leitura" é escrita à mão e sobrevive a cada nova geração. A pasta fica fora do Prettier.
- **Nas salas:** o anfitrião usa `addBot`/`removeBot` (`room:add-bot` e `room:remove-bot`), e o
  `RoomPlayer.bot` guarda a dificuldade. O `botControlling(room, actor)` diz se a vez é de bot.
  - O `playBots(roomCode)` da aplicação joga um lance por chamada, dentro da trava da sala.
  - No servidor, o bot runner (`apps/server/src/bots/bot-runner.ts`) decora o publisher e, a cada
    `GameChanged`, agenda o `playBots` depois de `botDelayMs` (`FORAGIDO_BOT_DELAY_MS`, 1 s por
    padrão; 150 ms no E2E).
  - Bots não têm sessão nem conexão: nenhum payload passa por socket, e eles não seguram a sala
    viva.
- **Partida rápida contra bots:** `quickMatchAgainstBots` ("Contra o bot fugitivo" e "Contra bots
  detetives"), tudo numa aba. O E2E é `e2e/bots.spec.ts`.

## Dedução, replay, timer e acessibilidade (ADR-0009, Fase 6a)

- **Configuração da sala:** `RoomSettings` ganhou `deduction` (padrão `true`) e `turnSeconds`
  (`TURN_SECONDS` = 0, 30, 60 ou 120; padrão 60, em `ROOM_DEFAULTS`). O contrato aplica os padrões
  a quem não manda os campos.
- **Projeção:** o `projectGame` recebe o `graph`, o `deduction` e o `timer`.
  - `possible`: o `possibleLocations` sobre os eventos públicos, nas duas visões.
  - `replay`: o `replayOf(events)`, só no fim. O contrato do detetive tem um `refine`, como o do
    `path`.
  - `timer`: `{ seconds, leftMs }`, relativo ao envio.
- **Timer:**
  - O `RoomRecord.turnStartedAt` é gravado a cada `commit`.
  - Na aplicação, o `turnDeadline(roomCode)` dá `{ version, leftMs }`. O `expireTurn(roomCode,
version)` só joga se a versão não mudou e o prazo venceu, e joga o `autoCommand` do
    `@foragido/bots`. Na vez de um bot não há prazo.
  - No servidor, o `turnTimer` (`apps/server/src/bots/turn-timer.ts`) decora o publisher sobre o
    bot runner. Os timers dele vêm do `AppConfig.timers`, e os testes usam `manualTimers()` de
    `src/testing/timers.ts` com o `fixedClock`.
  - Os testes que comparam bytes (`hidden-info`, `reconnection`) usam relógio fixo, porque o
    `leftMs` depende do relógio.
- **Cliente:**
  - a dedução: o halo `data-possible` no `GameBoard` e o `DeductionBar`, com a contagem e o botão
    de ocultar (`store.showPossible`);
  - o replay: o `board/replay.ts` puro (`replayFrame`), o `ReplayControls` e o
    `store.replay`/`seekReplay`;
  - a contagem: `game/useCountdown.ts` (`Date.now` e `setInterval`; testes com
    `vi.useFakeTimers`);
  - a acessibilidade: o `MoveList` ("Lances possíveis"), o `MapLegend` (`transportLegend`), a
    região viva `announcer` (`eventAnnouncement`) e a trava de foco no `TicketPicker`.
- **E2E:** `e2e/deduction-replay.spec.ts` e `e2e/a11y.spec.ts`. Este roda a auditoria do
  `@axe-core/playwright` (sem violações graves ou críticas) e uma vez jogada só pelo teclado.

## Lobby (`packages/domain/src/lobby/`, Fase 3)

- Regras de sala puras: `createRoom`, `joinRoom`, `chooseRole`, `updateSettings`, `setConnected`,
  `startRoom`, `finishRoom`, `controls` e `roomRules`, mais `addBot`, `removeBot` e
  `botControlling` (Fase 5). Os limites que não são de `GameRules` ficam
  em `ROOM_LIMITS`.
- Cada jogador escolhe "fugitivo" ou "detetive". No início, as peças (`detective-N` e depois
  `police-N`) são repartidas em rodízio entre os jogadores-detetive.

## Modelo do Gameplay (`packages/domain`, implementado na Fase 1)

- **Aggregate `Game` com event sourcing, no padrão decider (ADR-0003):** `gameDecider(graph)` →
  `{ initialState, decide, evolve }`, além de `replay(events)`.
  - O `decide` valida e devolve `Result<GameEvent[], GameError>`. Ele já inclui as consequências
    automáticas: pulos, avanço de rodada e fim de jogo, calculados no `settle()` de
    `game/decide.ts`.
  - O `evolve` só aplica fatos e não valida nada.
- **Comandos:** `StartGame`, `MoveFugitive`, `DoubleMoveFugitive` e `MoveDetective`.
- **Eventos:** `GameStarted`, `FugitiveMoved` (com `to` secreto), `FugitiveRevealed`,
  `DoubleMoveUsed`, `DetectiveMoved`, `DetectiveSkipped`, `RoundAdvanced` e `GameEnded`.
- **Policiais** são um `Detective` com `kind: 'police'`.
- **`MoveValidator`:** `legalMoves` / `validateMove` em `game/legal-moves.ts`, mais
  `reachableMoves(graph, mover)`, o núcleo que dispensa um `ActiveGame` e que o cliente usa para a
  prévia a partir da _view_. Use-os para destacar movimentos no cliente e nos bots.
- **Value objects:** `StationId` (branded), `TicketType`, `TicketWallet` (imutável), `Move`,
  `TravelLogEntry` e `GameRules`.
- Os números das regras vivem em `GameRules` (`BASE_RULES`, valores de `docs/regras.md`), nunca
  espalhados no código. As interpretações de regra estão em `docs/regras.md` §11.
- **Posições possíveis** (o `PossibleLocationsCalculator` do spec, Fase 5): `possibleLocations(graph,
publicEvents)` e `nextPossibleLocations`, em `game/possible-locations.ts`. Eles só recebem
  `PublicGameEvent` (`toPublicEvent`, em `game/public-events.ts`), então não têm como ver o segredo.
  A Fase 6 reusa esse cálculo no assistente de dedução.

## TDD (obrigatório)

- Ciclo **red → green → refactor**: o teste que falha vem **antes** do código. Cada regra rende
  um commit `test(domain): …` vermelho e depois um `feat(domain): …` verde. Testes de
  caracterização, que já passam na primeira execução, vão num commit `test(…)` que diz isso na
  mensagem.
- Os testes de domínio cobrem cada item de `docs/regras.md` e têm nomes em linguagem do negócio,
  em pt-BR (por exemplo, `"detetive não pode parar em estação ocupada por outro detetive"`).
- Utilitários de teste ficam em `packages/domain/src/testing/` (fora da cobertura e das regras de
  fronteira; os outros pacotes os importam de `@foragido/domain/testing`):
  - `aGame()`: builder de partidas, que monta um `ActiveGame` direto;
  - `aGraph()`: grafos mínimos;
  - `tinyCity()`: o mapa `maps/__fixtures__/tiny-city`;
  - `play()`: aplica comandos e falha se algum for rejeitado, com os helpers `moveFugitive`,
    `doubleMove`, `moveDetective`, `asActive` e `asFinished`;
  - `seededRandom()`: aleatoriedade determinística.
- Escreva property-based tests (fast-check) para as invariantes: o total de bilhetes se conserva, e
  o fugitivo nunca termina numa estação de detetive.
- Escreva testes de contrato do protocolo de tempo real, incluindo **um teste que falha se a posição
  oculta do fugitivo vazar em qualquer payload para um detetive** (já existe:
  `hidden-info.contract.test.ts`).
- Tenha E2E (Playwright) do fluxo feliz: criar sala → 2 abas → jogar até uma aparição.
- Cobertura mínima: 95% no `domain` e 80% no resto (configurado em `vitest.config.ts`).

## Convenções

- TypeScript `strict` (+ `noUncheckedIndexedAccess`), **sem `any`**. Erros de domínio usam
  `Result`/uniões discriminadas, e não exceções genéricas.
- O código, os identificadores e as mensagens de commit ficam em **inglês**. A UI, a documentação e
  os nomes de teste ficam em **pt-BR**.
- Commits pequenos no padrão Conventional Commits, um comportamento por commit.
- Toda decisão relevante vira um ADR curto em `docs/adr/` (modelo em `docs/adr/README.md`).
- Validação com Zod nos limites do sistema (HTTP, Socket.IO e arquivos de mapa), na entrada e na
  saída.

## Fluxo por fases

O plano tem 8 fases (0 Fundação → 7 Rio de Janeiro). A tabela está na seção 6 do spec original.

- **Antes de cada fase:** liste o que vai fazer e as dúvidas que tiver.
- **Ao terminar:** resuma o que foi feito, mostre como rodar e aponte os riscos que ficaram.
- **Pare ao fim de cada fase** e espere o OK antes de começar a próxima.
