/** Vizinhança não direcionada: estação → estações vizinhas (sem repetir, sem a própria). */
export type Adjacency = ReadonlyMap<number, ReadonlySet<number>>

export type Edge = readonly [number, number]

/** Monta a vizinhança. Arestas que citam estações fora da lista são ignoradas. */
export function adjacency(stations: Iterable<number>, edges: Iterable<Edge>): Adjacency {
  const result = new Map<number, Set<number>>()
  for (const id of stations) result.set(id, new Set())
  for (const [a, b] of edges) {
    const fromA = result.get(a)
    const fromB = result.get(b)
    if (!fromA || !fromB || a === b) continue
    fromA.add(b)
    fromB.add(a)
  }
  return result
}

/** Componentes conexos, na ordem em que aparecem; cada um em ordem crescente de id. */
export function components(graph: Adjacency): number[][] {
  const visited = new Set<number>()
  const result: number[][] = []
  for (const start of graph.keys()) {
    if (visited.has(start)) continue
    result.push([...distancesFrom(graph, start).keys()].sort((x, y) => x - y))
    for (const id of result.at(-1) ?? []) visited.add(id)
  }
  return result
}

/** Distância em número de conexões (busca em largura) de `start` a cada estação alcançável. */
export function distancesFrom(graph: Adjacency, start: number): Map<number, number> {
  const distances = new Map([[start, 0]])
  const queue = [start]
  for (let current = queue.shift(); current !== undefined; current = queue.shift()) {
    const distance = distances.get(current) ?? 0
    for (const next of graph.get(current) ?? []) {
      if (distances.has(next)) continue
      distances.set(next, distance + 1)
      queue.push(next)
    }
  }
  return distances
}
