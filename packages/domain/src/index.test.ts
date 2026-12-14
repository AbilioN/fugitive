import { describe, expect, it } from 'vitest'
import * as domain from './index'

describe('API pública do @foragido/domain', () => {
  it('expõe o aggregate Game (decider, evolve e replay) e o sorteio inicial', () => {
    expect(domain.gameDecider).toBeTypeOf('function')
    expect(domain.evolve).toBeTypeOf('function')
    expect(domain.replay).toBeTypeOf('function')
    expect(domain.initialState).toEqual({ status: 'not-started' })
    expect(domain.drawStartStations).toBeTypeOf('function')
  })

  it('expõe o MoveValidator, o grafo da cidade e as regras', () => {
    expect(domain.legalMoves).toBeTypeOf('function')
    expect(domain.validateMove).toBeTypeOf('function')
    expect(domain.CityGraph).toBeTypeOf('function')
    expect(domain.BASE_RULES.maxRounds).toBe(24)
    expect(domain.validateRules).toBeTypeOf('function')
  })

  it('expõe os value objects de bilhetes e estações', () => {
    expect(domain.TICKET_TYPES).toEqual(['taxi', 'bus', 'metro', 'black'])
    expect(domain.createWallet({ taxi: 1 }).counts.taxi).toBe(1)
    expect(domain.stationId(7)).toBe(7)
    expect(domain.ok(1)).toEqual({ ok: true, value: 1 })
  })

  it('expõe as regras de sala do Lobby', () => {
    expect(domain.createRoom).toBeTypeOf('function')
    expect(domain.joinRoom).toBeTypeOf('function')
    expect(domain.chooseRole).toBeTypeOf('function')
    expect(domain.updateSettings).toBeTypeOf('function')
    expect(domain.setConnected).toBeTypeOf('function')
    expect(domain.startRoom).toBeTypeOf('function')
    expect(domain.finishRoom).toBeTypeOf('function')
    expect(domain.controls).toBeTypeOf('function')
    expect(domain.roomRules).toBeTypeOf('function')
    expect(domain.generateRoomCode).toBeTypeOf('function')
    expect(domain.isRoomCode('ABC234')).toBe(true)
    expect(domain.ROOM_LIMITS.nickname.max).toBe(20)
  })
})
