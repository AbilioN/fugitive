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
  for (const event of events) {
    switch (event.type) {
      case 'GameStarted': {
        const occupied = new Set(event.detectives.map((detective) => detective.station))
        candidates = new Set(graph.startStations.filter((station) => !occupied.has(station)))
        break
      }
      case 'FugitiveMoved':
        candidates = expand(graph, candidates, event.ticket)
        break
      default:
        break
    }
  }
  return [...candidates].sort((a, b) => a - b)
}

/** As estações a um lance com o bilhete `ticket`, a partir de qualquer uma das candidatas. */
function expand(
  graph: CityGraph,
  candidates: ReadonlySet<StationId>,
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
