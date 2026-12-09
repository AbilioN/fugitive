import { z } from 'zod'
import { DEFAULT_VALIDATION_OPTIONS, type MapIssue, type ValidationOptions } from './issues'
import { mapErrors } from './map-errors'
import { mapWarnings } from './map-warnings'
import { mapMetrics, type MapMetrics } from './metrics'
import { MapFileSchema, type MapFile } from './schema'

export * from './issues'

export interface MapReport {
  /** Sem erros. Avisos não invalidam o mapa. */
  readonly valid: boolean
  readonly errors: readonly MapIssue[]
  readonly warnings: readonly MapIssue[]
  /** O mapa já tipado, quando o arquivo passa no esquema. */
  readonly map?: MapFile
  readonly metrics?: MapMetrics
}

/**
 * Valida um `map.json` (já lido como objeto): primeiro o esquema; se ele passa, os erros e avisos
 * de `docs/mapas.md` §3 e §4.
 */
export function validateMap(input: unknown, overrides: Partial<ValidationOptions> = {}): MapReport {
  const options = { ...DEFAULT_VALIDATION_OPTIONS, ...overrides }
  const parsed = MapFileSchema.safeParse(input, { error: z.locales.ptBR().localeError })
  if (!parsed.success) {
    return { valid: false, errors: parsed.error.issues.map(schemaIssue), warnings: [] }
  }
  const map = parsed.data
  const errors = mapErrors(map, options)
  return {
    valid: errors.length === 0,
    errors,
    warnings: mapWarnings(map, options),
    map,
    metrics: mapMetrics(map),
  }
}

function schemaIssue(issue: z.core.$ZodIssue): MapIssue {
  const path = issue.path.map(String).join('.') || '(raiz)'
  return { code: 'schema', message: `${path}: ${issue.message}`, stations: [] }
}
