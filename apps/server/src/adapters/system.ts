import type { Clock, IdGenerator, RandomSource } from '@foragido/application'
import { randomBytes, randomUUID } from 'node:crypto'

export function systemClock(): Clock {
  return { now: () => Date.now() }
}

/** Aleatoriedade criptográfica: o sorteio das posições e os códigos de sala não são previsíveis. */
export function cryptoRandom(): RandomSource {
  const buffer = new Uint32Array(1)
  return () => {
    crypto.getRandomValues(buffer)
    return (buffer[0] as number) / 2 ** 32
  }
}

export function cryptoIds(): IdGenerator {
  return {
    id: () => randomUUID(),
    token: () => randomBytes(32).toString('base64url'),
  }
}
