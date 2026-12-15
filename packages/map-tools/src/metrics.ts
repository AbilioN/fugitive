import { BASE_RULES } from '@foragido/domain'
import { adjacency, type Edge } from './graph-analysis'
import type { MapFile } from './schema'

export interface MapMetrics {
  readonly stations: number
  readonly connections: number
  /** Conexões por id de transporte da cidade. */
  readonly connectionsByTransport: Readonly<Record<string, number>>
  readonly startStations: number
  /** Grau = número de vizinhos distintos, por qualquer transporte. */
  readonly degree: {
    readonly min: number
    readonly max: number
    /** Média com duas casas decimais. */
    readonly average: number
    /** grau → quantas estações têm esse grau. */
    readonly histogram: Readonly<Record<number, number>>
  }
  /** Fração das estações atendidas por algum transporte que consome bilhete de metrô. */
  readonly metroCoverage: number
  /** Rodadas da partida na cidade: as das regras próprias ou as das regras base. */
  readonly rounds: number
}

export function mapMetrics(map: MapFile): MapMetrics {
  const graph = adjacency(
    map.stations.map((station) => station.id),
    map.connections.map((connection): Edge => [connection.a, connection.b]),
  )
  const degrees = [...graph.values()].map((neighbours) => neighbours.size)
  const histogram: Record<number, number> = {}
  for (const degree of degrees) histogram[degree] = (histogram[degree] ?? 0) + 1
  const connectionsByTransport: Record<string, number> = {}
  for (const { transport } of map.connections) {
    connectionsByTransport[transport] = (connectionsByTransport[transport] ?? 0) + 1
  }
  const total = degrees.reduce((sum, degree) => sum + degree, 0)

  return {
    stations: graph.size,
    connections: map.connections.length,
    connectionsByTransport,
    startStations: new Set(map.startStations).size,
    degree: {
      min: Math.min(...degrees),
      max: Math.max(...degrees),
      average: Math.round((total / degrees.length) * 100) / 100,
      histogram,
    },
    metroCoverage: metroStations(map).length / graph.size,
    rounds: map.rules?.maxRounds ?? BASE_RULES.maxRounds,
  }
}

/** Estações atendidas por algum transporte que consome bilhete de metrô, em ordem crescente. */
export function metroStations(map: MapFile): number[] {
  const metro = new Set(map.transports.filter((t) => t.ticket === 'metro').map((t) => t.id))
  const stations = new Set(map.stations.map((station) => station.id))
  const served = map.connections
    .filter((connection) => metro.has(connection.transport))
    .flatMap((connection) => [connection.a, connection.b])
    .filter((id) => stations.has(id))
  return [...new Set(served)].sort((x, y) => x - y)
}
