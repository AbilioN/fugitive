import type { CityGraph, Route } from '../map/city-graph'
import { err, ok, type Result } from '../shared/result'
import type { StationId } from '../shared/station-id'
import type { TicketType } from '../tickets/ticket'
import { hasTicket, type TicketWallet } from '../tickets/ticket-wallet'
import type { Move } from './move'
import type { ActiveGame, Detective } from './state'

/** Quem está se movendo. */
export type Actor =
  { readonly role: 'fugitive' } | { readonly role: 'detective'; readonly id: string }

export interface IllegalMoveError {
  readonly type: 'IllegalMove'
  readonly reason: 'no-connection' | 'wrong-ticket' | 'station-occupied' | 'no-ticket'
}

/** O que basta saber de uma peça para listar os lances dela. */
export interface Mover {
  readonly station: StationId
  readonly wallet: TicketWallet
  readonly isFugitive: boolean
  /** Estações onde esta peça não pode parar. */
  readonly blocked: ReadonlySet<StationId>
}

/** MoveValidator: todos os movimentos que a peça pode fazer agora (docs/regras.md §5 e §6). */
export function legalMoves(graph: CityGraph, state: ActiveGame, actor: Actor): Move[] {
  const mover = moverFor(state, actor)
  return mover ? reachableMoves(graph, mover) : []
}

/**
 * Os lances de uma peça a partir só do que se sabe dela. O cliente usa para pré-visualizar os
 * lances a partir da sua visão da partida, e o servidor revalida tudo.
 */
export function reachableMoves(graph: CityGraph, mover: Mover): Move[] {
  const moves: Move[] = []
  const add = (move: Move) => {
    if (!moves.some((m) => m.to === move.to && m.ticket === move.ticket)) moves.push(move)
  }
  for (const route of graph.routesFrom(mover.station)) {
    if (mover.blocked.has(route.to)) continue
    for (const ticket of ticketsFor(route, mover)) {
      if (hasTicket(mover.wallet, ticket)) add({ to: route.to, ticket })
    }
  }
  return moves
}

/** Explica por que um movimento é ilegal, na ordem: conexão, bilhete, ocupação, carteira. */
export function validateMove(
  graph: CityGraph,
  state: ActiveGame,
  actor: Actor,
  move: Move,
): Result<undefined, IllegalMoveError> {
  const illegal = (reason: IllegalMoveError['reason']) =>
    err<IllegalMoveError>({ type: 'IllegalMove', reason })
  const mover = moverFor(state, actor)
  const routes = mover
    ? graph.routesFrom(mover.station).filter((route) => route.to === move.to)
    : []
  if (!mover || routes.length === 0) return illegal('no-connection')
  if (!routes.some((route) => ticketsFor(route, mover).includes(move.ticket))) {
    return illegal('wrong-ticket')
  }
  if (mover.blocked.has(move.to)) return illegal('station-occupied')
  if (!hasTicket(mover.wallet, move.ticket)) return illegal('no-ticket')
  return ok(undefined)
}

/** Bilhetes que servem para uma rota: o do transporte e, para o fugitivo, o preto. */
function ticketsFor(route: Route, mover: Mover): TicketType[] {
  if (!mover.isFugitive) return route.specialOnly ? [] : [route.ticket]
  return route.specialOnly ? ['black'] : [route.ticket, 'black']
}

function moverFor(state: ActiveGame, actor: Actor): Mover | undefined {
  const stationsOf = (detectives: readonly Detective[]) =>
    new Set(detectives.map((detective) => detective.station))
  if (actor.role === 'fugitive') {
    return { ...state.fugitive, isFugitive: true, blocked: stationsOf(state.detectives) }
  }
  const detective = state.detectives.find((candidate) => candidate.id === actor.id)
  if (!detective) return undefined
  const others = state.detectives.filter((candidate) => candidate.id !== actor.id)
  return { ...detective, isFugitive: false, blocked: stationsOf(others) }
}
