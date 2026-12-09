import { fugitiveBlackTickets } from '../rules/game-rules'
import { createWallet, unlimitedWallet } from '../tickets/ticket-wallet'
import type { GameEvent, GameStarted } from './events'
import type { ActiveGame, GameState } from './state'

export const initialState: GameState = { status: 'not-started' }

/** Aplica um fato ao estado. Não valida nada: a validação é do `decide`. */
export function evolve(state: GameState, event: GameEvent): GameState {
  return state.status === 'not-started' ? started(event) : state
}

/** Reconstrói o estado de uma partida a partir dos seus eventos. */
export function replay(events: readonly GameEvent[]): GameState {
  return events.reduce(evolve, initialState)
}

function started({ mapId, rules, fugitiveStation, detectives }: GameStarted): ActiveGame {
  const detectiveCount = detectives.filter((detective) => detective.kind === 'detective').length
  return {
    status: 'in-progress',
    mapId,
    rules,
    fugitive: {
      station: fugitiveStation,
      wallet: createWallet({
        ...rules.fugitiveTickets,
        black: fugitiveBlackTickets(rules, detectiveCount),
      }),
      doubleMoves: rules.doubleMoves,
    },
    detectives: detectives.map((detective) => ({
      ...detective,
      wallet:
        detective.kind === 'police' ? unlimitedWallet() : createWallet(rules.detectiveTickets),
    })),
    round: 1,
    log: [],
    lastRevealed: null,
    discarded: { taxi: 0, bus: 0, metro: 0, black: 0 },
    turn: { actor: 'fugitive' },
  }
}
