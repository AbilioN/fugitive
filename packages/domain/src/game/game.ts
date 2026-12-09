import type { CityGraph } from '../map/city-graph'
import type { GameCommand } from './commands'
import { decide, type Decision } from './decide'
import type { GameEvent } from './events'
import { evolve, initialState } from './evolve'
import type { GameState } from './state'

export { evolve, initialState, replay } from './evolve'

/** O aggregate `Game` como decider (ADR-0003): `decide` valida, `evolve` aplica fatos. */
export interface GameDecider {
  readonly initialState: GameState
  /** Funções soltas (sem `this`): podem ser passadas direto, ex.: `events.reduce(game.evolve, s)`. */
  readonly decide: (state: GameState, command: GameCommand) => Decision
  readonly evolve: (state: GameState, event: GameEvent) => GameState
}

export function gameDecider(graph: CityGraph): GameDecider {
  return {
    initialState,
    decide: (state, command) => decide(graph, state, command),
    evolve,
  }
}
