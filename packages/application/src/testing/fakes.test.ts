import { describe, expect, it } from 'vitest'
import { fixedClock, inMemoryGames, inMemoryRooms, inMemorySessions, sequentialIds } from './fakes'
import {
  describeGameRepositoryContract,
  describeRoomRepositoryContract,
  describeSessionStoreContract,
} from './repository-contracts'

describeRoomRepositoryContract('fake em memória', inMemoryRooms)
describeGameRepositoryContract('fake em memória', inMemoryGames)
describeSessionStoreContract('fake em memória', inMemorySessions)

describe('Relógio e ids de teste', () => {
  it('o relógio fica parado até alguém avançá-lo', () => {
    const clock = fixedClock(1_000)
    clock.advance(500)

    expect(clock.now()).toBe(1_500)
  })

  it('os ids e tokens são sequenciais e previsíveis', () => {
    const ids = sequentialIds()

    expect([ids.id(), ids.id(), ids.token()]).toEqual(['id-1', 'id-2', 'token-1'])
  })
})
