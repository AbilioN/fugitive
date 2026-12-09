import {
  CityGraph,
  type ConnectionDefinition,
  type TransportDefinition,
} from '../map/city-graph'

/** Catálogo usado nos cenários de teste: os três transportes comuns e uma balsa especial. */
export const STANDARD_TRANSPORTS: readonly TransportDefinition[] = [
  { id: 'taxi', ticket: 'taxi', specialOnly: false },
  { id: 'bus', ticket: 'bus', specialOnly: false },
  { id: 'metro', ticket: 'metro', specialOnly: false },
  { id: 'ferry', ticket: 'black', specialOnly: true },
]

/**
 * Monta grafos mínimos para cenários de teste:
 * `aGraph().withTaxi(1, 2).withBus(2, 3).withFerry(3, 4).build()`.
 * As estações são inferidas das conexões. Sem `withStartStations`, todas são de início.
 */
export function aGraph(): GraphBuilder {
  return new GraphBuilder()
}

export class GraphBuilder {
  private readonly connections: ConnectionDefinition[] = []
  private readonly extraStations: number[] = []
  private starts: number[] | undefined

  withTaxi(a: number, b: number): this {
    return this.connect(a, b, 'taxi')
  }

  withBus(a: number, b: number): this {
    return this.connect(a, b, 'bus')
  }

  withMetro(a: number, b: number): this {
    return this.connect(a, b, 'metro')
  }

  withFerry(a: number, b: number): this {
    return this.connect(a, b, 'ferry')
  }

  /** Estações sem nenhuma conexão (isoladas). */
  withStations(...ids: number[]): this {
    this.extraStations.push(...ids)
    return this
  }

  withStartStations(...ids: number[]): this {
    this.starts = ids
    return this
  }

  build(): CityGraph {
    const ids = new Set<number>(this.extraStations)
    for (const { a, b } of this.connections) ids.add(a).add(b)
    const stations = [...ids].sort((x, y) => x - y)
    const result = CityGraph.create({
      id: 'grafo-de-teste',
      transports: STANDARD_TRANSPORTS,
      stations: stations.map((id) => ({ id })),
      connections: this.connections,
      startStations: this.starts ?? stations,
    })
    if (!result.ok) throw new Error(`Grafo de teste inválido: ${JSON.stringify(result.error)}`)
    return result.value
  }

  private connect(a: number, b: number, transport: string): this {
    this.connections.push({ a, b, transport })
    return this
  }
}
