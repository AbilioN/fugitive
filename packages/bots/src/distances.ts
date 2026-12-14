import type { CityGraph, StationId } from '@foragido/domain'

/** Distâncias, em lances, entre as estações de uma cidade. */
export interface Distances {
  /** Quantos lances de `from` a `to`; `Infinity` se não há caminho. */
  between(from: StationId, to: StationId): number
}

const cache = new WeakMap<CityGraph, Distances>()

/**
 * As distâncias para os detetives: por qualquer transporte comum, sem o especial (a barca), que
 * só o fugitivo usa. Calculadas uma vez por grafo, por busca em largura a partir de cada estação.
 */
export function detectiveDistances(graph: CityGraph): Distances {
  const cached = cache.get(graph)
  if (cached) return cached
  const table = new Map<StationId, Map<StationId, number>>()
  for (const station of graph.stationIds) table.set(station, breadthFirst(graph, station))
  const distances: Distances = {
    between: (from, to) => table.get(from)?.get(to) ?? Number.POSITIVE_INFINITY,
  }
  cache.set(graph, distances)
  return distances
}

function breadthFirst(graph: CityGraph, start: StationId): Map<StationId, number> {
  const found = new Map([[start, 0]])
  const queue = [start]
  for (let current = queue.shift(); current !== undefined; current = queue.shift()) {
    const distance = (found.get(current) ?? 0) + 1
    for (const route of graph.routesFrom(current)) {
      if (route.specialOnly || found.has(route.to)) continue
      found.set(route.to, distance)
      queue.push(route.to)
    }
  }
  return found
}
