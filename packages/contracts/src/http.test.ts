import { describe, expect, it } from 'vitest'
import { ErrorPayloadSchema, MapIdSchema, NicknameSchema, RoomCodeSchema } from './common'
import {
  CreateRoomRequestSchema,
  ErrorResponseSchema,
  JoinedResponseSchema,
  JoinRoomRequestSchema,
  MapListResponseSchema,
} from './http'

const ok = (schema: { safeParse: (value: unknown) => { success: boolean } }, value: unknown) =>
  schema.safeParse(value).success

describe('Tipos comuns do protocolo', () => {
  it('código de sala: 6 caracteres, sem I, O, 0 e 1', () => {
    expect(ok(RoomCodeSchema, 'ABC234')).toBe(true)
    expect(ok(RoomCodeSchema, 'abc234')).toBe(false)
    expect(ok(RoomCodeSchema, 'ABCIO1')).toBe(false)
    expect(ok(RoomCodeSchema, 'ABC2345')).toBe(false)
  })

  it('apelido: sem espaços nas pontas, de 1 a 20 caracteres', () => {
    expect(NicknameSchema.parse('  Ana ')).toBe('Ana')
    expect(ok(NicknameSchema, '   ')).toBe(false)
    expect(ok(NicknameSchema, 'x'.repeat(21))).toBe(false)
  })

  it('id de mapa: o mesmo kebab-case das pastas de cidade', () => {
    expect(ok(MapIdSchema, 'rio-de-janeiro')).toBe(true)
    expect(ok(MapIdSchema, '../segredos')).toBe(false)
    expect(ok(MapIdSchema, 'Rio')).toBe(false)
  })

  it('erro: um código conhecido e, às vezes, um detalhe', () => {
    expect(ok(ErrorPayloadSchema, { code: 'not-your-turn' })).toBe(true)
    expect(ok(ErrorPayloadSchema, { code: 'illegal-move', detail: 'no-connection' })).toBe(true)
    expect(ok(ErrorPayloadSchema, { code: 'qualquer-coisa' })).toBe(false)
  })
})

describe('HTTP: salas', () => {
  const settings = { mapId: 'tiny-city', detectives: 3, police: 0 }

  it('criar sala pede apelido e configuração', () => {
    expect(CreateRoomRequestSchema.parse({ nickname: ' Ana ', settings })).toEqual({
      nickname: 'Ana',
      settings: { ...settings, deduction: true, turnSeconds: 60 },
    })
    expect(ok(CreateRoomRequestSchema, { nickname: 'Ana' })).toBe(false)
    expect(ok(CreateRoomRequestSchema, { nickname: 'Ana', settings, admin: true })).toBe(false)
    expect(
      ok(CreateRoomRequestSchema, { nickname: 'Ana', settings: { ...settings, detectives: 2.5 } }),
    ).toBe(false)
  })

  it('entrar na sala pede só o apelido', () => {
    expect(ok(JoinRoomRequestSchema, { nickname: 'Bia' })).toBe(true)
    expect(ok(JoinRoomRequestSchema, {})).toBe(false)
  })

  it('a resposta traz a sessão do jogador', () => {
    expect(ok(JoinedResponseSchema, { roomCode: 'ABC234', playerId: 'p1', token: 't' })).toBe(true)
    expect(ok(JoinedResponseSchema, { roomCode: 'ABC234', playerId: 'p1' })).toBe(false)
  })

  it('as respostas de erro trazem o código', () => {
    expect(ok(ErrorResponseSchema, { error: { code: 'room-not-found' } })).toBe(true)
  })
})

describe('HTTP: mapas', () => {
  it('a lista de cidades traz id, nome, estações, rodadas e detetives indicados', () => {
    const rio = {
      id: 'rio-de-janeiro',
      name: 'Rio de Janeiro',
      stations: 72,
      rounds: 22,
      recommendedDetectives: { min: 3, max: 4 },
    }

    expect(ok(MapListResponseSchema, [rio])).toBe(true)
    expect(ok(MapListResponseSchema, [{ ...rio, recommendedDetectives: null }])).toBe(true)
    expect(ok(MapListResponseSchema, [{ ...rio, rounds: undefined }])).toBe(false)
    expect(ok(MapListResponseSchema, [{ id: 'rio-de-janeiro' }])).toBe(false)
  })
})
