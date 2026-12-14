import type { MapFile } from '@foragido/map-tools'
import { offsetSegment, parallelOffset, type Point } from './geometry'

/** Uma conexão pronta para desenhar. */
export interface ConnectionLine {
  /** `a-b-transporte`: único no mapa. */
  readonly id: string
  readonly a: number
  readonly b: number
  readonly transport: string
  readonly start: Point
  readonly end: Point
  readonly color: string
  readonly width: number
  readonly dash: string | undefined
  /** Padrão "duplo": uma linha clara por cima da colorida. */
  readonly double: boolean
}

type MapLayout = Pick<MapFile, 'background' | 'stations' | 'transports' | 'connections'>

const FALLBACK_COLOR = '#8a9199'

const DASHES: Readonly<Record<string, (unit: number) => string>> = {
  dashed: (unit) => `${unit * 3} ${unit * 2}`,
  dotted: (unit) => `${unit * 0.1} ${unit * 1.6}`,
}

/** Unidade de desenho proporcional ao tamanho da imagem: linhas e estações legíveis em qualquer mapa. */
export function drawingUnit(background: { width: number; height: number }): number {
  return Math.max(background.width, background.height) / 500
}

/**
 * As conexões do mapa prontas para desenhar. As paralelas entre as mesmas estações ficam lado a
 * lado, e o padrão do transporte (tracejado, pontilhado, duplo) não depende só da cor.
 */
export function connectionLines(map: MapLayout): ConnectionLine[] {
  const unit = drawingUnit(map.background)
  const position = new Map(map.stations.map((station) => [station.id, station]))
  const transports = new Map(map.transports.map((transport) => [transport.id, transport]))
  const groups = new Map<string, number>()
  const slots = map.connections.map(({ a, b }) => {
    const key = `${Math.min(a, b)}-${Math.max(a, b)}`
    const index = groups.get(key) ?? 0
    groups.set(key, index + 1)
    return { key, index }
  })
  return map.connections.flatMap((connection, i) => {
    const from = position.get(connection.a)
    const to = position.get(connection.b)
    const slot = slots[i]
    if (!from || !to || !slot) return []
    const transport = transports.get(connection.transport)
    const count = groups.get(slot.key) ?? 1
    const [start, end] = offsetSegment(from, to, parallelOffset(slot.index, count, unit * 2))
    const pattern = transport?.pattern ?? 'solid'
    return [
      {
        id: `${connection.a}-${connection.b}-${connection.transport}`,
        a: connection.a,
        b: connection.b,
        transport: connection.transport,
        start,
        end,
        color: transport?.color ?? FALLBACK_COLOR,
        width: unit * (pattern === 'double' ? 1.8 : 1.1),
        dash: DASHES[pattern]?.(unit),
        double: pattern === 'double',
      },
    ]
  })
}
