import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { stationId, type StationId } from '../shared/station-id'
import { seededRandom } from '../testing/random'
import { tinyCity } from '../testing/tiny-city'
import { drawStartStations } from './setup'

const pool: StationId[] = tinyCity().startStations.slice()

describe('Sorteio das estações iniciais', () => {
  it('sorteia uma estação por peça, sem repetição e só entre as estações de início', () => {
    const result = drawStartStations(pool, 6, seededRandom(7))

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value).toHaveLength(6)
    expect(new Set(result.value).size).toBe(6)
    expect(result.value.every((station) => pool.includes(station))).toBe(true)
  })

  it('é determinístico para a mesma fonte de aleatoriedade', () => {
    expect(drawStartStations(pool, 6, seededRandom(42))).toEqual(
      drawStartStations(pool, 6, seededRandom(42)),
    )
  })

  it('rejeita sortear mais estações do que as de início disponíveis', () => {
    const smallPool = [stationId(1), stationId(2)]

    expect(drawStartStations(smallPool, 3, seededRandom(1))).toEqual({
      ok: false,
      error: { type: 'NotEnoughStartStations', available: 2, requested: 3 },
    })
  })

  it('para qualquer semente e quantidade possível, nunca repete nem sai do pool', () => {
    fc.assert(
      fc.property(fc.integer(), fc.integer({ min: 0, max: pool.length }), (seed, count) => {
        const result = drawStartStations(pool, count, seededRandom(seed))
        if (!result.ok) return false
        return (
          result.value.length === count &&
          new Set(result.value).size === count &&
          result.value.every((station) => pool.includes(station))
        )
      }),
    )
  })

  it('não altera a lista de estações de início recebida', () => {
    const copy = [...pool]

    drawStartStations(pool, 10, seededRandom(3))

    expect(pool).toEqual(copy)
  })
})
