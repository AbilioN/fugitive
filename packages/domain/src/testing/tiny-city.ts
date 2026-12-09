import tinyCityJson from '../../../../maps/__fixtures__/tiny-city/map.json'
import { CityGraph, type CityGraphDefinition } from '../map/city-graph'

/**
 * Definição do mapa fixture `maps/__fixtures__/tiny-city`.
 * O cast é provisório: na Fase 2 o loader do map-tools valida o JSON com Zod.
 */
export const tinyCityDefinition = tinyCityJson as CityGraphDefinition

export function tinyCity(): CityGraph {
  const result = CityGraph.create(tinyCityDefinition)
  if (!result.ok) throw new Error(`tiny-city inválido: ${JSON.stringify(result.error)}`)
  return result.value
}
