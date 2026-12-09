import { fugitiveBlackTickets } from '../rules/game-rules'
import {
  createWallet,
  receiveTicket,
  unlimitedWallet,
  withdrawTicket,
} from '../tickets/ticket-wallet'
import type { DetectiveMoved, FugitiveMoved, GameEvent, GameStarted } from './events'
import type { ActiveGame, FinishedGame, GameState, Turn } from './state'

export const initialState: GameState = { status: 'not-started' }

type Match = ActiveGame | FinishedGame

/** Aplica um fato ao estado. Não valida nada: a validação é do `decide`. */
export function evolve(state: GameState, event: GameEvent): GameState {
  if (event.type === 'GameStarted') return started(event)
  // Fatos de jogada só existem depois do início; um fluxo de eventos válido nunca cai aqui.
  if (state.status === 'not-started') return state
  return applyToMatch(state, event)
}

/** Reconstrói o estado de uma partida a partir dos seus eventos. */
export function replay(events: readonly GameEvent[]): GameState {
  return events.reduce(evolve, initialState)
}

function applyToMatch(state: Match, event: Exclude<GameEvent, GameStarted>): Match {
  switch (event.type) {
    case 'FugitiveMoved':
      return fugitiveMoved(state, event)
    case 'FugitiveRevealed':
      return {
        ...state,
        lastRevealed: event.station,
        log: state.log.map((entry) =>
          entry.round === event.round ? { ...entry, revealedAt: event.station } : entry,
        ),
      }
    case 'DetectiveMoved':
      return detectiveMoved(state, event)
    case 'DoubleMoveUsed':
      return {
        ...state,
        fugitive: { ...state.fugitive, doubleMoves: state.fugitive.doubleMoves - 1 },
      }
    case 'DetectiveSkipped':
      return { ...state, turn: nextDetective(state, 0) }
    case 'RoundAdvanced':
      return { ...state, round: event.round, turn: { actor: 'fugitive' } }
    case 'GameEnded':
      return { ...state, status: 'ended', winner: event.winner, reason: event.reason }
  }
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

function fugitiveMoved(state: Match, { round, ticket, to }: FugitiveMoved): Match {
  return {
    ...state,
    fugitive: {
      ...state.fugitive,
      station: to,
      wallet: withdrawTicket(state.fugitive.wallet, ticket),
    },
    discarded: { ...state.discarded, [ticket]: state.discarded[ticket] + 1 },
    log: [...state.log, { round, ticket }],
    round,
    turn: { actor: 'detectives', index: 0, moved: 0 },
  }
}

function detectiveMoved(state: Match, { detectiveId, ticket, to }: DetectiveMoved): Match {
  const mover = state.detectives.find((detective) => detective.id === detectiveId)
  const transfersTicket = mover?.kind === 'detective'
  return {
    ...state,
    detectives: state.detectives.map((detective) =>
      detective.id === detectiveId
        ? { ...detective, station: to, wallet: withdrawTicket(detective.wallet, ticket) }
        : detective,
    ),
    fugitive: transfersTicket
      ? { ...state.fugitive, wallet: receiveTicket(state.fugitive.wallet, ticket) }
      : state.fugitive,
    turn: nextDetective(state, 1),
  }
}

/** Passa a vez ao próximo detetive, somando `moved` se o atual se moveu. */
function nextDetective({ turn }: Match, moved: 0 | 1): Turn {
  return turn.actor === 'detectives'
    ? { actor: 'detectives', index: turn.index + 1, moved: turn.moved + moved }
    : turn
}
