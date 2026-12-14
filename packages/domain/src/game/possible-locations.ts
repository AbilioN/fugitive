import type { CityGraph, Route } from '../map/city-graph'
import type { StationId } from '../shared/station-id'
import type { TicketType } from '../tickets/ticket'
import type { PublicGameEvent } from './public-events'

/**
 * PossibleLocationsCalculator: as estações onde o fugitivo pode estar, só com o que todos sabem
 * (ADR-0008). Recebe eventos públicos, então não tem como usar a posição secreta. Em ordem
 * crescente.
 */
export function possibleLocations(
  graph: CityGraph,
  events: readonly PublicGameEvent[],
): StationId[] {
  let candidates = new Set<StationId>()
  let lastLanding: StationId | null = null
  const detectives = new Map<string, StationId>()
  const occupied = () => new Set(detectives.values())
  for (const event of events) {
    switch (event.type) {
      case 'GameStarted':
        for (const { id, station } of event.detectives) detectives.set(id, station)
        candidates = without(new Set(graph.startStations), occupied())
        break
      case 'FugitiveMoved':
        candidates = new Set(
          nextPossibleLocations(graph, [...candidates], event.ticket, occupied()),
        )
        break
      case 'FugitiveRevealed':
        candidates = new Set([event.station])
        break
      case 'DetectiveMoved':
        // Se o detetive tivesse parado no fugitivo, a partida teria acabado na captura.
        detectives.set(event.detectiveId, event.to)
        candidates.delete(event.to)
        lastLanding = event.to
        break
      case 'GameEnded':
        // A captura acontece quando um detetive para na estação do fugitivo.
        if (event.reason === 'captured' && lastLanding !== null) candidates = new Set([lastLanding])
        break
      default:
        break
    }
  }
  return [...candidates].sort((a, b) => a - b)
}

/**
 * Um lance do fugitivo a partir de um conjunto conhecido: as estações a um lance com o bilhete
 * `ticket`, fora as ocupadas por detetives, onde ele não pode parar (regras §5). Em ordem
 * crescente. O bot fugitivo usa para medir a incerteza que cada lance deixa (ADR-0008).
 */
export function nextPossibleLocations(
  graph: CityGraph,
  possible: readonly StationId[],
  ticket: TicketType,
  occupied: ReadonlySet<StationId>,
): StationId[] {
  const next = without(expand(graph, possible, ticket), occupied)
  return [...next].sort((a, b) => a - b)
}

function without(stations: Set<StationId>, removed: ReadonlySet<StationId>): Set<StationId> {
  for (const station of removed) stations.delete(station)
  return stations
}

/** As estações a um lance com o bilhete `ticket`, a partir de qualquer uma das candidatas. */
function expand(
  graph: CityGraph,
  candidates: Iterable<StationId>,
  ticket: TicketType,
): Set<StationId> {
  const next = new Set<StationId>()
  for (const station of candidates) {
    for (const route of graph.routesFrom(station)) {
      if (accepts(route, ticket)) next.add(route.to)
    }
  }
  return next
}

/** O preto serve em qualquer conexão; os outros bilhetes, só no próprio transporte comum. */
function accepts(route: Route, ticket: TicketType): boolean {
  return ticket === 'black' || (!route.specialOnly && route.ticket === ticket)
}
