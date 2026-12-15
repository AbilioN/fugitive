import type { MapConnection, MapFile, MapStation, MapTransport } from '@foragido/map-tools'
import type { Point } from '../board/geometry'

/**
 * Operações puras do editor sobre um `map.json`: cada uma devolve um mapa novo e nunca altera o
 * recebido, o que deixa o desfazer/refazer trivial.
 */

export type { Point }

/** Catálogo inicial de um mapa novo (paleta provisória de `docs/mapas.md`). */
export const DEFAULT_TRANSPORTS: readonly MapTransport[] = [
  {
    id: 'taxi',
    label: 'Táxi',
    ticket: 'taxi',
    color: '#4C9BE8',
    specialOnly: false,
    pattern: 'solid',
  },
  {
    id: 'bus',
    label: 'Ônibus',
    ticket: 'bus',
    color: '#E8833A',
    specialOnly: false,
    pattern: 'dashed',
  },
  {
    id: 'metro',
    label: 'Metrô',
    ticket: 'metro',
    color: '#8E44AD',
    specialOnly: false,
    pattern: 'double',
  },
  {
    id: 'barca',
    label: 'Barca',
    ticket: 'black',
    color: '#0E7C7B',
    specialOnly: true,
    pattern: 'dotted',
  },
]

export interface NewMapOptions {
  readonly id: string
  readonly name: string
  readonly width: number
  readonly height: number
  /** Nome do arquivo da imagem de fundo dentro da pasta da cidade. */
  readonly background: string
}

export function newMap({ id, name, width, height, background }: NewMapOptions): MapFile {
  return {
    id,
    name,
    version: 1,
    background: { file: background, width, height },
    transports: DEFAULT_TRANSPORTS.map((transport) => ({ ...transport })),
    stations: [],
    connections: [],
    startStations: [],
  }
}

const pixel = ({ x, y }: Point): Point => ({ x: Math.round(x), y: Math.round(y) })

/** Cria uma estação com o próximo número livre (maior id + 1). */
export function addStation(map: MapFile, at: Point): { map: MapFile; id: number } {
  const id = Math.max(0, ...map.stations.map((station) => station.id)) + 1
  return { map: { ...map, stations: [...map.stations, { id, ...pixel(at) }] }, id }
}

export function moveStation(map: MapFile, id: number, to: Point): MapFile {
  return updateStation(map, id, (station) => ({ ...station, ...pixel(to) }))
}

export function setLabel(map: MapFile, id: number, label: string): MapFile {
  const trimmed = label.trim()
  return updateStation(map, id, ({ id: station, x, y }) =>
    trimmed ? { id: station, x, y, label: trimmed } : { id: station, x, y },
  )
}

/** Liga duas estações com um transporte; se a conexão já existe (em qualquer ordem), desliga. */
export function toggleConnection(map: MapFile, a: number, b: number, transport: string): MapFile {
  if (a === b) return map
  const same = (connection: MapConnection) =>
    connection.transport === transport &&
    ((connection.a === a && connection.b === b) || (connection.a === b && connection.b === a))
  const connections = map.connections.some(same)
    ? map.connections.filter((connection) => !same(connection))
    : [...map.connections, { a: Math.min(a, b), b: Math.max(a, b), transport }]
  return { ...map, connections }
}

export function toggleStart(map: MapFile, id: number): MapFile {
  const startStations = map.startStations.includes(id)
    ? map.startStations.filter((start) => start !== id)
    : [...map.startStations, id].sort((x, y) => x - y)
  return { ...map, startStations }
}

export type RenumberResult =
  | { readonly ok: true; readonly map: MapFile }
  | { readonly ok: false; readonly reason: 'invalid-id' | 'id-taken' | 'unknown-station' }

/** Troca o número de uma estação, atualizando conexões e estações de início. */
export function renumberStation(map: MapFile, from: number, to: number): RenumberResult {
  if (!Number.isInteger(to) || to < 1) return { ok: false, reason: 'invalid-id' }
  if (!map.stations.some((station) => station.id === from)) {
    return { ok: false, reason: 'unknown-station' }
  }
  if (from !== to && map.stations.some((station) => station.id === to)) {
    return { ok: false, reason: 'id-taken' }
  }
  const swap = (id: number) => (id === from ? to : id)
  return {
    ok: true,
    map: {
      ...map,
      stations: map.stations.map((station) => ({ ...station, id: swap(station.id) })),
      connections: map.connections.map((connection) => ({
        ...connection,
        a: swap(connection.a),
        b: swap(connection.b),
      })),
      startStations: map.startStations.map(swap).sort((x, y) => x - y),
    },
  }
}

/** Apaga a estação, as conexões dela e a marcação de início. */
export function deleteStation(map: MapFile, id: number): MapFile {
  return {
    ...map,
    stations: map.stations.filter((station) => station.id !== id),
    connections: map.connections.filter((connection) => connection.a !== id && connection.b !== id),
    startStations: map.startStations.filter((start) => start !== id),
  }
}

/**
 * O `map.json` para salvar na pasta da cidade: chaves na ordem do esquema, estações e inícios em
 * ordem de id, conexões por estação e pela ordem do catálogo de transportes. Diferenças no git
 * ficam pequenas.
 */
export function exportMap(map: MapFile): string {
  const order = (transport: string) => map.transports.findIndex(({ id }) => id === transport)
  const connections = map.connections
    .map(({ a, b, transport }) => ({ a: Math.min(a, b), b: Math.max(a, b), transport }))
    .sort((x, y) => x.a - y.a || x.b - y.b || order(x.transport) - order(y.transport))
  const ordered: MapFile = {
    id: map.id,
    name: map.name,
    version: map.version,
    background: map.background,
    ...(map.thumbnail === undefined ? {} : { thumbnail: map.thumbnail }),
    transports: map.transports,
    stations: [...map.stations].sort((x, y) => x.id - y.id),
    connections,
    startStations: [...map.startStations].sort((x, y) => x - y),
    // Variantes da cidade (ADR-0010): o editor não mexe nelas, mas também não as perde.
    ...(map.rules === undefined ? {} : { rules: map.rules }),
    ...(map.recommendedDetectives === undefined
      ? {}
      : { recommendedDetectives: map.recommendedDetectives }),
    ...(map.attribution === undefined ? {} : { attribution: map.attribution }),
    ...(map.drawingScale === undefined ? {} : { drawingScale: map.drawingScale }),
  }
  return `${JSON.stringify(ordered, null, 2)}\n`
}

function updateStation(
  map: MapFile,
  id: number,
  change: (station: MapStation) => MapStation,
): MapFile {
  return {
    ...map,
    stations: map.stations.map((station) => (station.id === id ? change(station) : station)),
  }
}
