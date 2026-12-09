import tinyCityJson from '../../../../maps/__fixtures__/tiny-city/map.json'
import { CityGraph, type CityGraphDefinition } from '../map/city-graph'

/**
 * Definição do mapa fixture `maps/__fixtures__/tiny-city`.
 * O cast é seguro: o domínio não pode depender do map-tools (seria um ciclo), e os testes do
 * map-tools e o `map:check --all` garantem que este JSON é um mapa válido (ADR-0004).
 */
export const tinyCityDefinition = tinyCityJson as CityGraphDefinition

export function tinyCity(): CityGraph {
  const result = CityGraph.create(tinyCityDefinition)
  if (!result.ok) throw new Error(`tiny-city inválido: ${JSON.stringify(result.error)}`)
  return result.value
}
