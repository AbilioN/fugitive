export type MapErrorCode =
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
  | 'invalid-rules'
  | 'invalid-recommendation'
  // Pacote em disco (entrada Node):
  | 'file-missing'
  | 'invalid-json'
  | 'id-mismatch'

export type MapWarningCode =
  | 'dead-end'
  | 'overlapping-stations'
  | 'metro-coverage'
  | 'start-stations-too-close'
  | 'too-many-special-connections'

export type MapIssueCode = MapErrorCode | MapWarningCode

export interface MapIssue {
  readonly code: MapIssueCode
  /** Mensagem para quem edita o mapa (pt-BR). */
  readonly message: string
  /** Estações envolvidas, para o editor destacá-las. */
  readonly stations: readonly number[]
}

export function issue(
  code: MapIssueCode,
  message: string,
  stations: readonly number[] = [],
): MapIssue {
  return { code, message, stations }
}

/** Limites das validações (valores padrão de `docs/mapas.md` §3 e §4). */
export interface ValidationOptions {
  readonly minStartStations: number
  /** Estações mais próximas que isso (em px da imagem) se sobrepõem na tela. */
  readonly overlapPx: number
  /** Fração das estações atendidas pelo metrô: [mínimo, máximo]. */
  readonly metroCoverage: readonly [number, number]
  /** Distância mínima, em movimentos de táxi, entre duas estações de início. */
  readonly minStartDistance: number
  readonly maxSpecialConnections: number
}

export const DEFAULT_VALIDATION_OPTIONS: ValidationOptions = {
  minStartStations: 18,
  overlapPx: 30,
  metroCoverage: [0.1, 0.15],
  minStartDistance: 2,
  maxSpecialConnections: 3,
}
