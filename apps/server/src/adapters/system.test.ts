import { describe, expect, it } from 'vitest'
import { cryptoIds, cryptoRandom, systemClock } from './system'

describe('Adapters do sistema', () => {
  it('o relógio dá o instante atual em milissegundos', () => {
    const before = Date.now()
    const now = systemClock().now()

    expect(now).toBeGreaterThanOrEqual(before)
    expect(now).toBeLessThanOrEqual(Date.now())
  })

  it('a aleatoriedade fica em [0, 1)', () => {
    const random = cryptoRandom()
    const values = Array.from({ length: 1000 }, () => random())

    expect(values.every((value) => value >= 0 && value < 1)).toBe(true)
    expect(new Set(values).size).toBeGreaterThan(990)
  })

  it('os ids não se repetem', () => {
    const ids = cryptoIds()
    const values = Array.from({ length: 100 }, () => ids.id())

    expect(new Set(values).size).toBe(100)
  })

  it('os tokens são segredos longos (256 bits) e seguros para URL', () => {
    const token = cryptoIds().token()

    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(cryptoIds().token()).not.toBe(token)
  })
})
