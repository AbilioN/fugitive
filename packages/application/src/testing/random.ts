import type { RandomSource } from '@foragido/domain'
import { seededRandom } from '@foragido/domain/testing'

/** Aleatoriedade roteirizada: usa os valores enfileirados e, sem eles, uma fonte com semente. */
export interface ScriptedRandom extends RandomSource {
  push(...values: number[]): void
}

export function scriptedRandom(fallback: RandomSource = seededRandom(1)): ScriptedRandom {
  const queue: number[] = []
  const random = () => queue.shift() ?? fallback()
  return Object.assign(random, { push: (...values: number[]) => queue.push(...values) })
}

/** Os valores que fazem o `drawStartStations` sortear exatamente `stations`, nesta ordem. */
export function drawValues(pool: readonly number[], stations: readonly number[]): number[] {
  const deck = [...pool]
  return stations.map((station) => {
    const index = deck.indexOf(station)
    if (index < 0) throw new Error(`A estação ${String(station)} não está no sorteio.`)
    const value = (index + 0.5) / deck.length
    deck.splice(index, 1)
    return value
  })
}

/** Os valores que fazem o `generateRoomCode` produzir `code`. */
export function codeValues(code: string, alphabet: string): number[] {
  return Array.from(code, (char) => (alphabet.indexOf(char) + 0.5) / alphabet.length)
}
