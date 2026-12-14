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
        // O fugitivo não pode parar numa estação ocupada por detetive (regras §5).
        candidates = without(expand(graph, candidates, event.ticket), occupied())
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

function without(stations: Set<StationId>, removed: ReadonlySet<StationId>): Set<StationId> {
  for (const station of removed) stations.delete(station)
  return stations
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
