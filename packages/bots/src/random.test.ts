import { describe, expect, it } from 'vitest'
import { seededRandom } from './random'

describe('Aleatoriedade com semente do simulador', () => {
  it('a mesma semente dá a mesma sequência, sempre entre 0 e 1', () => {
    const first = seededRandom(7)
    const second = seededRandom(7)
    const values = Array.from({ length: 50 }, () => first())

    expect(values).toEqual(Array.from({ length: 50 }, () => second()))
    expect(values.every((value) => value >= 0 && value < 1)).toBe(true)
  })

  it('sementes diferentes dão sequências diferentes', () => {
    expect(seededRandom(1)()).not.toBe(seededRandom(2)())
  })
})
