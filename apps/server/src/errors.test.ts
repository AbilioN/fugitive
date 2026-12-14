import { ErrorPayloadSchema } from '@foragido/contracts'
import { describe, expect, it } from 'vitest'
import { httpStatus, toErrorPayload } from './errors'

describe('Erros enviados ao cliente', () => {
  it('cada erro da aplicação vira um código do contrato', () => {
    expect(toErrorPayload({ type: 'RoomNotFound' })).toEqual({ code: 'room-not-found' })
    expect(toErrorPayload({ type: 'NotYourTurn' })).toEqual({ code: 'not-your-turn' })
    expect(toErrorPayload({ type: 'ConcurrencyConflict' })).toEqual({ code: 'conflict' })
  })

  it('o motivo vai no detalhe', () => {
    expect(toErrorPayload({ type: 'IllegalMove', reason: 'no-ticket' })).toEqual({
      code: 'illegal-move',
      detail: 'no-ticket',
    })
    expect(toErrorPayload({ type: 'NotReady', problem: 'no-fugitive' })).toEqual({
      code: 'not-ready',
      detail: 'no-fugitive',
    })
    expect(toErrorPayload({ type: 'RoleUnavailable', role: 'fugitive' })).toEqual({
      code: 'role-unavailable',
      detail: 'fugitive',
    })
  })

  it('o resultado sempre respeita o contrato', () => {
    const payload = toErrorPayload({ type: 'NotEnoughStartStations', available: 2, requested: 3 })

    expect(ErrorPayloadSchema.parse(payload)).toEqual({ code: 'not-enough-start-stations' })
  })

  it('no HTTP, cada erro tem o status certo', () => {
    expect(httpStatus({ type: 'RoomNotFound' })).toBe(404)
    expect(httpStatus({ type: 'MapNotFound' })).toBe(404)
    expect(httpStatus({ type: 'InvalidSession' })).toBe(401)
    expect(httpStatus({ type: 'NotHost' })).toBe(403)
    expect(httpStatus({ type: 'RoomFull' })).toBe(409)
    expect(httpStatus({ type: 'NicknameTaken' })).toBe(409)
    expect(httpStatus({ type: 'InvalidNickname' })).toBe(422)
    expect(httpStatus({ type: 'InvalidSettings', problem: 'police' })).toBe(422)
  })
})
