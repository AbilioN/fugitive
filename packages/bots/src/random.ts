import type { RandomSource } from '@foragido/domain'

/**
 * Aleatoriedade com semente (mulberry32), para o simulador dar o mesmo resultado com a mesma
 * semente. As partidas de verdade usam a aleatoriedade do servidor.
 */
export function seededRandom(seed: number): RandomSource {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
