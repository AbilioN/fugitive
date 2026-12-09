import { err, ok, type Result } from '../shared/result'
import type { StationId } from '../shared/station-id'

/** Fonte de aleatoriedade injetada: devolve um número em [0, 1). */
export type RandomSource = () => number

export interface NotEnoughStartStationsError {
  readonly type: 'NotEnoughStartStations'
  readonly available: number
  readonly requested: number
}

/** Sorteia `count` estações distintas do pool, retirando-as de uma cópia (sem reposição). */
export function drawStartStations(
  pool: readonly StationId[],
  count: number,
  random: RandomSource,
): Result<StationId[], NotEnoughStartStationsError> {
  if (count > pool.length) {
    return err({ type: 'NotEnoughStartStations', available: pool.length, requested: count })
  }
  const deck = [...pool]
  const drawn: StationId[] = []
  for (let i = 0; i < count; i++) {
    drawn.push(...deck.splice(Math.floor(random() * deck.length), 1))
  }
  return ok(drawn)
}
