import { adjacency, distancesFrom, type Edge } from './graph-analysis'
import { issue, type MapIssue, type ValidationOptions } from './issues'
import { taxiGraph } from './map-errors'
import type { MapFile } from './schema'

/** Avisos: o mapa funciona, mas algo pode atrapalhar o jogo ou a leitura (mapas §3 e §4). */
export function mapWarnings(map: MapFile, options: ValidationOptions): MapIssue[] {
  return [
    ...deadEnds(map),
    ...overlaps(map, options),
    ...metroCoverage(map, options),
    ...closeStarts(map, options),
    ...specialConnections(map, options),
  ]
}

function deadEnds(map: MapFile): MapIssue[] {
  const graph = adjacency(
    map.stations.map((station) => station.id),
    map.connections.map((connection): Edge => [connection.a, connection.b]),
  )
  const ends = [...graph].filter(([, neighbours]) => neighbours.size === 1).map(([id]) => id)
  if (ends.length === 0) return []
  return [issue('dead-end', `Becos sem saída (um vizinho só): ${ends.join(', ')}.`, ends)]
}

function overlaps(map: MapFile, { overlapPx }: ValidationOptions): MapIssue[] {
  const warnings: MapIssue[] = []
  map.stations.forEach((first, index) => {
    for (const second of map.stations.slice(index + 1)) {
      const distance = Math.hypot(first.x - second.x, first.y - second.y)
      if (distance >= overlapPx) continue
      warnings.push(
        issue(
          'overlapping-stations',
          `As estações ${first.id} e ${second.id} estão a ${Math.round(distance)} px uma da outra (mínimo ${overlapPx}).`,
          [first.id, second.id],
        ),
      )
    }
  })
  return warnings
}

/** O metrô é raro e poderoso: por padrão, atende de 10 a 15% das estações (mapas §4). */
function metroCoverage(map: MapFile, options: ValidationOptions): MapIssue[] {
  const metro = new Set(map.transports.filter((t) => t.ticket === 'metro').map((t) => t.id))
  const stations = new Set(map.stations.map((station) => station.id))
  const served = new Set(
    map.connections
      .filter((connection) => metro.has(connection.transport))
      .flatMap((connection) => [connection.a, connection.b])
      .filter((id) => stations.has(id)),
  )
  const coverage = served.size / stations.size
  const [min, max] = options.metroCoverage
  if (coverage >= min && coverage <= max) return []
  const percent = (fraction: number) => `${Math.round(fraction * 100)}%`
  return [
    issue(
      'metro-coverage',
      `O metrô atende ${percent(coverage)} das estações (${served.size} de ${stations.size}); o recomendado é de ${percent(min)} a ${percent(max)}.`,
      [...served].sort((x, y) => x - y),
    ),
  ]
}

/** Ninguém deve começar a menos de N movimentos de táxi de outro jogador (mapas §4). */
function closeStarts(map: MapFile, { minStartDistance }: ValidationOptions): MapIssue[] {
  const graph = taxiGraph(map)
  const starts = [...new Set(map.startStations)].filter((id) => graph.has(id))
  const pairs: [number, number][] = []
  for (const start of starts) {
    const distances = distancesFrom(graph, start)
    for (const other of starts) {
      const distance = distances.get(other)
      if (other > start && distance !== undefined && distance < minStartDistance) {
        pairs.push([start, other])
      }
    }
  }
  if (pairs.length === 0) return []
  const involved = [...new Set(pairs.flat())].sort((x, y) => x - y)
  return [
    issue(
      'start-stations-too-close',
      `Estações de início a menos de ${minStartDistance} movimentos de táxi uma da outra: ${pairs.map(([a, b]) => `${a}–${b}`).join(', ')}.`,
      involved,
    ),
  ]
}

/** A conexão especial é a rota de fuga do fugitivo, não uma malha (mapas §4). */
function specialConnections(map: MapFile, options: ValidationOptions): MapIssue[] {
  const special = new Set(map.transports.filter((t) => t.specialOnly).map((t) => t.id))
  const connections = map.connections.filter((connection) => special.has(connection.transport))
  if (connections.length <= options.maxSpecialConnections) return []
  return [
    issue(
      'too-many-special-connections',
      `Há ${connections.length} conexões especiais; o recomendado é no máximo ${options.maxSpecialConnections}.`,
      [...new Set(connections.flatMap((connection) => [connection.a, connection.b]))],
    ),
  ]
}
