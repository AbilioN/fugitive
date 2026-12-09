import { z } from 'zod'
import { adjacency, components, type Edge } from './graph-analysis'
import { MapFileSchema, type MapConnection, type MapFile } from './schema'

export type MapIssueCode =
  | 'schema'
  | 'duplicate-station'
  | 'duplicate-transport'
  | 'unknown-station'
  | 'unknown-transport'
  | 'self-loop'
  | 'duplicate-connection'
  | 'special-ticket-mismatch'
  | 'taxi-disconnected'
  | 'station-without-taxi'
  | 'unknown-start-station'
  | 'duplicate-start-station'
  | 'too-few-start-stations'
  | 'out-of-bounds'

export interface MapIssue {
  readonly code: MapIssueCode
  /** Mensagem para quem edita o mapa (pt-BR). */
  readonly message: string
  /** Estações envolvidas, para o editor destacá-las. */
  readonly stations: readonly number[]
}

export interface MapReport {
  /** Sem erros. Avisos não invalidam o mapa. */
  readonly valid: boolean
  readonly errors: readonly MapIssue[]
  readonly warnings: readonly MapIssue[]
  /** O mapa já tipado, quando o arquivo passa no esquema. */
  readonly map?: MapFile
}

/** Limites das validações (valores padrão de `docs/mapas.md` §3 e §4). */
export interface ValidationOptions {
  readonly minStartStations: number
}

export const DEFAULT_VALIDATION_OPTIONS: ValidationOptions = {
  minStartStations: 18,
}

/** Valida um `map.json` (já lido como objeto) contra o esquema e as regras de `docs/mapas.md` §3. */
export function validateMap(input: unknown, overrides: Partial<ValidationOptions> = {}): MapReport {
  const options = { ...DEFAULT_VALIDATION_OPTIONS, ...overrides }
  const parsed = MapFileSchema.safeParse(input, { error: z.locales.ptBR().localeError })
  if (!parsed.success) {
    return { valid: false, errors: parsed.error.issues.map(schemaIssue), warnings: [] }
  }
  const map = parsed.data
  const errors = [
    ...structuralErrors(map),
    ...taxiErrors(map),
    ...startErrors(map, options),
    ...boundsErrors(map),
  ]
  return { valid: errors.length === 0, errors, warnings: [], map }
}

function schemaIssue(issue: z.core.$ZodIssue): MapIssue {
  const path = issue.path.map(String).join('.') || '(raiz)'
  return { code: 'schema', message: `${path}: ${issue.message}`, stations: [] }
}

function issue(code: MapIssueCode, message: string, stations: readonly number[] = []): MapIssue {
  return { code, message, stations }
}

const describeConnection = ({ a, b, transport }: MapConnection) => `${a}–${b} (${transport})`

function structuralErrors(map: MapFile): MapIssue[] {
  const errors: MapIssue[] = []

  for (const id of duplicates(map.stations.map((station) => station.id))) {
    errors.push(issue('duplicate-station', `A estação ${id} aparece mais de uma vez.`, [id]))
  }
  for (const id of duplicates(map.transports.map((transport) => transport.id))) {
    errors.push(issue('duplicate-transport', `O transporte "${id}" aparece mais de uma vez.`))
  }
  for (const transport of map.transports) {
    if (transport.specialOnly !== (transport.ticket === 'black')) {
      errors.push(
        issue(
          'special-ticket-mismatch',
          `O transporte "${transport.id}" ${transport.specialOnly ? 'é especial e tem de consumir o bilhete preto' : 'consome o bilhete preto e por isso tem de ser especial (specialOnly)'}.`,
        ),
      )
    }
  }

  const stations = new Set(map.stations.map((station) => station.id))
  const transports = new Set(map.transports.map((transport) => transport.id))
  const seen = new Set<string>()
  for (const connection of map.connections) {
    const { a, b, transport } = connection
    const name = describeConnection(connection)
    const missing = [a, b].filter((id) => !stations.has(id))
    if (missing.length > 0) {
      errors.push(
        issue(
          'unknown-station',
          `A conexão ${name} cita estação inexistente: ${missing.join(', ')}.`,
          [a, b],
        ),
      )
    }
    if (!transports.has(transport)) {
      errors.push(
        issue('unknown-transport', `A conexão ${name} usa um transporte fora do catálogo.`, [a, b]),
      )
    }
    if (a === b) {
      errors.push(issue('self-loop', `A conexão ${name} liga a estação a ela mesma.`, [a]))
    }
    const key = `${Math.min(a, b)}-${Math.max(a, b)}-${transport}`
    if (seen.has(key)) {
      errors.push(issue('duplicate-connection', `A conexão ${name} está repetida.`, [a, b]))
    }
    seen.add(key)
  }
  return errors
}

/**
 * O detetive sempre consegue chegar a qualquer estação, nem que seja de táxi. Conta como táxi todo
 * transporte da cidade que consome bilhete de táxi.
 */
function taxiErrors(map: MapFile): MapIssue[] {
  const taxi = new Set(map.transports.filter((t) => t.ticket === 'taxi').map((t) => t.id))
  const edges = map.connections
    .filter((connection) => taxi.has(connection.transport))
    .map((connection): Edge => [connection.a, connection.b])
  const all = adjacency(
    map.stations.map((station) => station.id),
    edges,
  )
  const withoutTaxi = [...all].filter(([, neighbours]) => neighbours.size === 0).map(([id]) => id)
  const served = adjacency(
    [...all.keys()].filter((id) => !withoutTaxi.includes(id)),
    edges,
  )
  const [main = [], ...islands] = components(served).sort((x, y) => y.length - x.length)

  const errors: MapIssue[] = []
  if (withoutTaxi.length > 0) {
    errors.push(
      issue(
        'station-without-taxi',
        `Estações sem nenhuma conexão de táxi: ${withoutTaxi.join(', ')}.`,
        withoutTaxi,
      ),
    )
  }
  if (islands.length > 0) {
    const cut = islands.flat().sort((x, y) => x - y)
    errors.push(
      issue(
        'taxi-disconnected',
        `Só de táxi não se chega da parte principal (${main.length} estações) a estas: ${cut.join(', ')}.`,
        cut,
      ),
    )
  }
  return errors
}

function startErrors(map: MapFile, options: ValidationOptions): MapIssue[] {
  const errors: MapIssue[] = []
  const stations = new Set(map.stations.map((station) => station.id))
  const unknown = map.startStations.filter((id) => !stations.has(id))
  if (unknown.length > 0) {
    errors.push(
      issue(
        'unknown-start-station',
        `Estações de início que não existem no mapa: ${unknown.join(', ')}.`,
        unknown,
      ),
    )
  }
  const repeated = duplicates(map.startStations)
  if (repeated.length > 0) {
    errors.push(
      issue(
        'duplicate-start-station',
        `Estações de início repetidas: ${repeated.join(', ')}.`,
        repeated,
      ),
    )
  }
  const distinct = new Set(map.startStations).size
  if (distinct < options.minStartStations) {
    errors.push(
      issue(
        'too-few-start-stations',
        `São ${distinct} estações de início; o mínimo é ${options.minStartStations}.`,
      ),
    )
  }
  return errors
}

/** As coordenadas estão em pixels da imagem de fundo, então a estação tem de cair dentro dela. */
function boundsErrors(map: MapFile): MapIssue[] {
  const { width, height } = map.background
  const outside = map.stations
    .filter(({ x, y }) => x < 0 || y < 0 || x > width || y > height)
    .map((station) => station.id)
  if (outside.length === 0) return []
  return [
    issue(
      'out-of-bounds',
      `Estações fora da imagem de fundo (${width}×${height}): ${outside.join(', ')}.`,
      outside,
    ),
  ]
}

function duplicates<T>(values: readonly T[]): T[] {
  const seen = new Set<T>()
  const repeated = new Set<T>()
  for (const value of values) {
    if (seen.has(value)) repeated.add(value)
    seen.add(value)
  }
  return [...repeated]
}
