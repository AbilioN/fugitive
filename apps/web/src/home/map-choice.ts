import type { MapSummary } from '@foragido/contracts'

/** Se o mapa foi feito para esse número de detetives. Um mapa que não diz serve para qualquer um. */
function suits(map: MapSummary, detectives: number): boolean {
  const recommended = map.recommendedDetectives
  return !recommended || (detectives >= recommended.min && detectives <= recommended.max)
}

/**
 * O mapa para um número de detetives (ADR-0010): o atual, se ele serve; senão o primeiro da lista
 * indicado para esse número. Sem nenhum indicado, fica o atual (ou, sem mapa escolhido, o primeiro
 * da lista). Escolher o mapa à mão não passa por aqui: só mudar o número de detetives.
 */
export function mapForDetectives(
  maps: readonly MapSummary[],
  detectives: number,
  current: string,
): string {
  const chosen = maps.find((map) => map.id === current)
  if (!Number.isInteger(detectives)) return chosen?.id ?? current
  if (chosen && suits(chosen, detectives)) return chosen.id
  const suggested = maps.find((map) => map.recommendedDetectives && suits(map, detectives))
  return suggested?.id ?? chosen?.id ?? maps[0]?.id ?? current
}
