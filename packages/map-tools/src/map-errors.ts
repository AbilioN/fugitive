import { BASE_RULES, validateRules, type InvalidRulesError } from '@foragido/domain'
import { adjacency, components, type Adjacency, type Edge } from './graph-analysis'
import { issue, type MapIssue, type ValidationOptions } from './issues'
import type { MapConnection, MapFile } from './schema'

/** Erros: o mapa não pode ser usado enquanto houver algum. */
export function mapErrors(map: MapFile, options: ValidationOptions): MapIssue[] {
  return [
    ...structuralErrors(map),
    ...taxiErrors(map),
    ...startErrors(map, options),
    ...boundsErrors(map),
    ...variantErrors(map),
  ]
}

/** Vizinhança só por táxi: conta como táxi todo transporte da cidade que consome bilhete de táxi. */
export function taxiGraph(
  map: MapFile,
  include: (station: number) => boolean = () => true,
): Adjacency {
  const taxi = new Set(map.transports.filter((t) => t.ticket === 'taxi').map((t) => t.id))
  const edges = map.connections
    .filter((connection) => taxi.has(connection.transport))
    .map((connection): Edge => [connection.a, connection.b])
  return adjacency(map.stations.map((station) => station.id).filter(include), edges)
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
  const all = taxiGraph(map)
  const withoutTaxi = [...all].filter(([, neighbours]) => neighbours.size === 0).map(([id]) => id)
  const served = taxiGraph(map, (id) => !withoutTaxi.includes(id))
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

const RULE_PROBLEMS: Readonly<Record<InvalidRulesError['problem'], string>> = {
  'max-rounds': 'o número de rodadas tem de ser pelo menos 1',
  'reveal-rounds': 'toda rodada de aparição tem de caber nas rodadas da partida',
  'ticket-counts': 'as quantidades de bilhetes têm de ser inteiras e não negativas',
  'detective-range': 'a faixa de detetives é inválida',
  police: 'o número de policiais é inválido',
  'double-moves': 'o número de movimentos duplos tem de ser inteiro e não negativo',
}

/** As regras próprias e a recomendação de detetives da cidade (ADR-0010). */
function variantErrors(map: MapFile): MapIssue[] {
  const errors: MapIssue[] = []
  const rules = validateRules({ ...BASE_RULES, ...map.rules })
  if (!rules.ok) {
    errors.push(
      issue(
        'invalid-rules',
        `As regras da cidade não valem sobre as regras base: ${RULE_PROBLEMS[rules.error.problem]}.`,
      ),
    )
  }
  const recommended = map.recommendedDetectives
  const { min, max } = BASE_RULES.detectives
  if (
    recommended &&
    (recommended.min < min || recommended.max > max || recommended.min > recommended.max)
  ) {
    errors.push(
      issue(
        'invalid-recommendation',
        `Os detetives indicados (${recommended.min}–${recommended.max}) têm de ficar entre ${min} e ${max}, com o mínimo até o máximo.`,
      ),
    )
  }
  return errors
}

export function duplicates<T>(values: readonly T[]): T[] {
  const seen = new Set<T>()
  const repeated = new Set<T>()
  for (const value of values) {
    if (seen.has(value)) repeated.add(value)
    seen.add(value)
  }
  return [...repeated]
}
