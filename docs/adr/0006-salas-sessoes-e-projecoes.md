# ADR-0006: Salas, sessões e projeções por papel

- **Status:** aceito
- **Data:** 2026-12-14

## Contexto

A Fase 3 entrega o jogo online. Os jogadores criam uma sala, entram por um código de convite,
escolhem papéis, iniciam a partida e reconectam depois de uma queda. O servidor é autoritativo
(ADR-0001), e cada jogador só pode ver o que o seu papel permite. As regras de §2 de
`docs/regras.md` também valem aqui: são de 2 a 5 detetives, um jogador pode controlar mais de
um, e no modo policial os policiais são controlados pelos detetives.

## Decisão

### Regras de sala no domínio (Lobby)

As regras de sala são puras e ficam em `packages/domain/src/lobby/`, com TDD, cobertura de 95% e
erros em `Result`:

- a sala é estado simples, sem event sourcing;
- funções: `createRoom`, `joinRoom`, `chooseRole`, `updateSettings`, `setConnected`,
  `startRoom`, `finishRoom` e `controls`.

O domínio passa a ter dois contextos: o Gameplay, que é o núcleo, e o Lobby.

- **Código de convite:** 6 caracteres sem os que se confundem (I, O, 0 e 1), sorteados pela
  aleatoriedade injetada.
- **Papel e distribuição automática:**
  - cada jogador escolhe só "fugitivo" ou "detetive";
  - o anfitrião define quantos detetives (2 a 5) e policiais (0 a 3) a partida tem;
  - cabem o fugitivo e no máximo um jogador por peça de detetive.
- **Início:** a sala precisa de um fugitivo, de pelo menos um jogador-detetive e de todos os
  jogadores com papel. As peças são repartidas em rodízio entre os jogadores-detetive, na ordem de
  entrada: primeiro os detetives (`detective-1`…), depois os policiais (`police-1`…). A partida usa
  as regras base com `maxPolice` igual ao número de policiais.
- **Depois do início:** ninguém novo entra, e quem já estava pode reconectar.

### Sessões

Cada jogador é anônimo: tem um apelido e uma sessão. O token é um segredo de 256 bits
(`node:crypto`), devolvido só a quem criou a sala ou entrou nela. O `SessionStore` liga o token à
sala e ao jogador.

### Casos de uso e ports (`packages/application`)

- **Ports:**
  - `RoomRepository`, `GameRepository` (eventos com concorrência otimista) e `SessionStore`;
  - `MapCatalog`, `Clock`, `RandomSource` e `IdGenerator`;
  - `EventPublisher`, cujas notificações não carregam dados: `RoomChanged` e
    `GameChanged { from }`.

  Os repositórios são assíncronos, para o PostgreSQL entrar depois.

- **Casos de uso:**
  - `createRoom`, `joinRoom`, `authenticate`, `connect` e `disconnect`;
  - `chooseRole`, `updateSettings`, `startGame` e `play`;
  - as consultas `roomView` e `gameUpdate`, e `expireIdleRooms`.

  O `play` só aceita lances de peças que o jogador controla (`NotYourPiece`). A vez e a
  legalidade continuam com o domínio.

- **Uma operação por sala de cada vez:** uma trava por chave (`keyedLock`) serializa os casos de
  uso da mesma sala. Sem ela, dois pedidos intercalados nos `await` perderiam atualizações.
- **Sala ociosa:** uma sala sem nenhuma conexão por 30 minutos é removida, com as sessões e a
  partida. O servidor varre as salas a cada minuto.

### Projeções por papel

`projectGame` monta a `FugitiveView` ou a `DetectiveView` a partir dos eventos. Quem recebe a
visão do fugitivo é decidido pela sala (`assignment.fugitive`), e não pelo pedido.

- **Os detetives veem:**
  - as peças perseguidoras, com estação, bilhetes e controlador;
  - o diário, com as aparições;
  - a carteira do fugitivo, que dá para deduzir do diário e dos lances deles.
- **Os detetives não veem** a estação atual do fugitivo nem o trajeto dele. **O trajeto só é
  revelado a todos no fim da partida**, para a tela de fim de jogo.
- **Eventos:** `projectEvents` copia cada evento campo a campo para os detetives, sem o
  `fugitiveStation` do `GameStarted` e sem o `to` do `FugitiveMoved`. Um campo secreto novo não
  vaza por descuido.
- **Bilhete ilimitado** (policial) é serializado como `"unlimited"`, porque `Infinity` não existe
  em JSON.

## Consequências

- O cliente nunca recebe a regra "de verdade". Ele pode usar o domínio para pré-visualizar os
  lances, e o servidor revalida tudo.
- O estado vive em memória e se perde quando o servidor reinicia. Os ports permitem trocar por um
  banco depois, mas aí a trava por sala precisa ir para o banco.
- **Em aberto** (fases seguintes): entrar depois do início, sair ou expulsar jogador, revanche,
  completar a mesa com bots (Fase 5) e o timer por turno (Fase 6). Hoje, um jogador desconectado
  trava a vez até voltar.
