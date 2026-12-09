import { CityGraph, err, ok, type Result } from '@foragido/domain'
import type { MapFile } from './schema'
import { validateMap, type MapReport, type ValidationOptions } from './validate'

export interface LoadedMap {
  readonly map: MapFile
  /** O grafo do domínio: cada transporte já mapeado para o bilhete do jogo que consome. */
  readonly graph: CityGraph
  /** O relatório completo, com os avisos e as métricas. */
  readonly report: MapReport
}

/** Valida um `map.json` e monta o `CityGraph` do domínio. Mapas com erro devolvem o relatório. */
export function loadMap(
  input: unknown,
  options: Partial<ValidationOptions> = {},
): Result<LoadedMap, MapReport> {
  const report = validateMap(input, options)
  if (!report.valid || !report.map) return err(report)
  const graph = CityGraph.create(report.map)
  if (!graph.ok) {
    // A validação cobre todas as checagens do domínio; chegar aqui é bug do map-tools.
    throw new Error(`Mapa aprovado pelo map-tools e rejeitado pelo domínio: ${graph.error.type}`)
  }
  return ok({ map: report.map, graph: graph.value, report })
}
