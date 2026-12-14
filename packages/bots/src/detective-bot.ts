import {
  reachableMoves,
  ticketCount,
  withdrawTicket,
  type CityGraph,
  type MoveDetective,
  type StationId,
  type TicketType,
} from '@foragido/domain'
import type { Scored } from './choose'
import { detectiveDistances } from './distances'
import type { DetectiveKnowledge } from './knowledge'

/** Os pesos da nota dos detetives (ADR-0008). */
const WEIGHTS = {
  /** Pela chance de parar no fugitivo (1 / número de posições possíveis). */
  capture: 100,
  /** Pela fração das saídas do fugitivo que fica a um lance de algum detetive. */
  cover: 10,
  /** Por lance de distância média das posições possíveis até o detetive mais próximo. */
  closeness: 3,
  /** Parar onde a peça fica sem bilhete para sair. */
  stuck: 50,
} as const
const CLOSENESS_CAP = 8
/** O custo de gastar cada bilhete. O metrô fica para os saltos longos. */
const TICKET_COST: Readonly<Record<TicketType, number>> = {
  taxi: 0.1,
  bus: 0.3,
  metro: 0.8,
  black: 0,
}

/**
 * As opções da peça perseguidora da vez, com as notas: a chance de captura, o cerco das saídas
 * possíveis do fugitivo, a distância até onde ele pode estar e o gasto de bilhete. Cada detetive
 * vê onde os outros pararam, então a nota do cerco já evita que eles empilhem.
 */
export function detectiveOptions(
  graph: CityGraph,
  knowledge: DetectiveKnowledge,
): Scored<MoveDetective>[] {
  const { turn, possible } = knowledge
  const piece = turn.actor === 'detectives' ? knowledge.detectives[turn.index] : undefined
  if (!piece) return []
  const others = knowledge.detectives.filter((detective) => detective.id !== piece.id)
  const distances = detectiveDistances(graph)
  const frontier = escapes(graph, possible)

  const moves = reachableMoves(graph, {
    station: piece.station,
    wallet: piece.wallet,
    isFugitive: false,
    blocked: new Set(others.map((detective) => detective.station)),
  })
  return moves.map((move) => {
    const team = [...others.map((detective) => detective.station), move.to]
    const nearest = (station: StationId) =>
      Math.min(CLOSENESS_CAP, ...team.map((from) => distances.between(from, station)))
    const capture = possible.includes(move.to) ? 1 / possible.length : 0
    const closeness = average(possible.map(nearest))
    const covered = [...frontier].filter((station) => nearest(station) <= 1).length
    const cover = frontier.size === 0 ? 0 : covered / frontier.size
    const left = withdrawTicket(piece.wallet, move.ticket)
    const stuck =
      reachableMoves(graph, {
        station: move.to,
        wallet: left,
        isFugitive: false,
        blocked: new Set(),
      }).length === 0
    // Quanto menos sobra do bilhete, mais caro ele fica; policiais têm bilhetes ilimitados.
    const scarcity = 1 + 3 / (ticketCount(piece.wallet, move.ticket) + 1)
    const cost = piece.kind === 'police' ? 0 : TICKET_COST[move.ticket] * scarcity
    return {
      option: { type: 'MoveDetective', detectiveId: piece.id, move },
      score:
        WEIGHTS.capture * capture +
        WEIGHTS.cover * cover -
        WEIGHTS.closeness * closeness -
        (stuck ? WEIGHTS.stuck : 0) -
        cost,
    }
  })
}

/** As posições possíveis e as estações a um lance delas, por qualquer conexão. */
function escapes(graph: CityGraph, possible: readonly StationId[]): Set<StationId> {
  const stations = new Set(possible)
  for (const station of possible) {
    for (const route of graph.routesFrom(station)) stations.add(route.to)
  }
  return stations
}

function average(values: readonly number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length
}
