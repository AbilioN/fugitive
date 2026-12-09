# ADR-0003: Aggregate `Game` com event sourcing (padrão decider)

- **Status:** aceito
- **Data:** 2026-12-09

## Contexto

A partida precisa de três coisas que dependem do histórico completo:

- **reconexão:** o jogador que cai precisa recuperar o estado atual;
- **replay:** no fim da partida, o trajeto real do fugitivo é animado e revelado;
- **projeções por papel:** o fugitivo vê tudo, e os detetives veem só o diário e as aparições.

As regras também precisam ser puras e determinísticas para TDD, property tests e o simulador de bots (Fase 5).

## Decisão

O aggregate `Game` usa **event sourcing** no padrão _decider_, só com funções puras:

```ts
const { initialState, decide, evolve } = gameDecider(cityGraph)

decide(state, command) // → Result<GameEvent[], GameError>
evolve(state, event) // → GameState
replay(events) // = events.reduce(evolve, initialState)
```

- **Comandos:** `StartGame`, `MoveFugitive`, `DoubleMoveFugitive` e `MoveDetective`.
- **Eventos:** `GameStarted`, `FugitiveMoved`, `DoubleMoveUsed`, `FugitiveRevealed`,
  `DetectiveMoved`, `DetectiveSkipped`, `RoundAdvanced` e `GameEnded`. Eles são dados serializáveis
  e não carregam o grafo: o `GameStarted` guarda só o `mapId`.
- **O `decide` concentra a validação.** Depois do movimento pedido, ele emite também as
  consequências automáticas: os detetives sem movimento pulados, o avanço de rodada e o fim de
  jogo. A partida nunca fica parada esperando uma decisão impossível.
- **O `evolve` não valida nada.** Ele só aplica fatos. Por exemplo, a transferência do bilhete do
  detetive para o fugitivo é uma consequência derivada de `DetectiveMoved`, e não um evento à parte.
- **O `FugitiveMoved` carrega o destino real (payload secreto).** As projeções da camada de
  aplicação (Fase 3) removem esse dado antes de qualquer envio a um detetive.

## Consequências

- Reconexão e replay saem de graça, porque o estado é sempre `replay(events)`.
- O repositório de partidas (Fase 3) guarda uma lista de eventos por partida.
- Os testes podem montar estados direto (com o _test data builder_) ou por eventos. Um property
  test garante que `replay` reproduz o estado.
- Mudar a forma de um evento depois de existirem partidas salvas exige versionar ou fazer _upcasting_
  dos eventos. Isso só importa quando houver persistência real (PostgreSQL).
