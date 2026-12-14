import type { DetectiveViewDto, FugitiveViewDto } from '@foragido/contracts'
import {
  createWallet,
  reachableMoves,
  stationId,
  TICKET_TYPES,
  unlimitedWallet,
  withdrawTicket,
  type Mover,
  type TicketType,
} from '@foragido/domain'
import type { MapTransport } from '@foragido/map-tools'
import type { City } from '../api/http'

export type GameView = FugitiveViewDto | DetectiveViewDto

/** A peça que se move: o fugitivo ou uma das peças perseguidoras. */
export type MovingPiece =
  { readonly kind: 'fugitive' } | { readonly kind: 'detective'; readonly pieceId: string }

/** Um lance escolhido: destino e bilhete. */
export interface PlannedMove {
  readonly to: number
  readonly ticket: TicketType
}

export interface TicketOption {
  readonly ticket: TicketType
  /** Os transportes que levam até a estação com esse bilhete (o preto serve para qualquer um). */
  readonly transports: readonly MapTransport[]
}

export interface StationOption {
  readonly station: number
  readonly tickets: readonly TicketOption[]
}

/** De onde a peça parte, com que bilhetes e onde não pode parar, segundo a visão do jogador. */
function moverOf(view: GameView, piece: MovingPiece, midway?: PlannedMove): Mover | null {
  const stationsOf = (pieces: GameView['pieces']) =>
    new Set(pieces.map((other) => stationId(other.station)))
  if (piece.kind === 'fugitive') {
    if (view.role !== 'fugitive') return null
    const wallet = createWallet(view.fugitive.tickets)
    return {
      station: stationId(midway?.to ?? view.fugitive.station),
      wallet: midway ? withdrawTicket(wallet, midway.ticket) : wallet,
      isFugitive: true,
      blocked: stationsOf(view.pieces),
    }
  }
  const self = view.pieces.find((candidate) => candidate.id === piece.pieceId)
  if (!self) return null
  return {
    station: stationId(self.station),
    wallet: self.tickets === 'unlimited' ? unlimitedWallet() : createWallet(self.tickets),
    isFugitive: false,
    blocked: stationsOf(view.pieces.filter((other) => other.id !== self.id)),
  }
}

/**
 * Prévia dos lances da peça (o servidor revalida tudo): para cada estação alcançável, os bilhetes
 * possíveis e os transportes que levam até lá. `midway` é a primeira perna de um movimento duplo.
 */
export function moveOptions(
  city: City,
  view: GameView,
  piece: MovingPiece,
  midway?: PlannedMove,
): StationOption[] {
  const mover = moverOf(view, piece, midway)
  if (!mover) return []
  const transports = new Map(city.map.transports.map((transport) => [transport.id, transport]))
  const routes = city.graph.routesFrom(mover.station)
  const byStation = new Map<number, TicketOption[]>()
  for (const move of reachableMoves(city.graph, mover)) {
    const via = routes
      .filter((route) => route.to === move.to)
      .filter(
        (route) => move.ticket === 'black' || (route.ticket === move.ticket && !route.specialOnly),
      )
      .flatMap((route) => transports.get(route.transport) ?? [])
    const unique = [...new Map(via.map((transport) => [transport.id, transport])).values()]
    byStation.set(move.to, [
      ...(byStation.get(move.to) ?? []),
      { ticket: move.ticket, transports: unique },
    ])
  }
  const order = (ticket: TicketType) => TICKET_TYPES.indexOf(ticket)
  return [...byStation.entries()]
    .sort(([a], [b]) => a - b)
    .map(([station, tickets]) => ({
      station,
      tickets: [...tickets].sort((a, b) => order(a.ticket) - order(b.ticket)),
    }))
}

/** A peça que este jogador move agora, ou `null` se não é a vez dele. */
export function myTurn(view: GameView): MovingPiece | null {
  const { turn } = view
  if (view.status !== 'in-progress' || !turn) return null
  if (turn.actor === 'fugitive') return view.role === 'fugitive' ? { kind: 'fugitive' } : null
  return view.controlledPieces.includes(turn.pieceId)
    ? { kind: 'detective', pieceId: turn.pieceId }
    : null
}

/** O fugitivo pode usar um movimento duplo agora (docs/regras.md §7). */
export function canDoubleMove(view: GameView): boolean {
  return (
    view.role === 'fugitive' &&
    myTurn(view)?.kind === 'fugitive' &&
    view.fugitive.doubleMoves > 0 &&
    view.round + 1 <= view.maxRounds
  )
}
