import { describe, expect, it } from 'vitest'
import {
  AckSchema,
  ChooseRolePayloadSchema,
  CLIENT_EVENTS,
  HandshakeAuthSchema,
  MovePayloadSchema,
  SERVER_EVENTS,
  StartPayloadSchema,
  UpdateSettingsPayloadSchema,
} from './socket'

const ok = (schema: { safeParse: (value: unknown) => { success: boolean } }, value: unknown) =>
  schema.safeParse(value).success

describe('Socket: conexão', () => {
  it('o handshake leva o token da sessão', () => {
    expect(ok(HandshakeAuthSchema, { token: 'abc' })).toBe(true)
    expect(ok(HandshakeAuthSchema, { token: '' })).toBe(false)
    expect(ok(HandshakeAuthSchema, {})).toBe(false)
  })

  it('os nomes dos eventos são fixos', () => {
    expect(CLIENT_EVENTS).toEqual({
      chooseRole: 'room:choose-role',
      updateSettings: 'room:update-settings',
      start: 'room:start',
      move: 'game:move',
    })
    expect(SERVER_EVENTS).toEqual({ room: 'room:state', game: 'game:state' })
  })
})

describe('Socket: pedidos do cliente', () => {
  it('escolher papel aceita fugitivo, detetive ou nenhum', () => {
    for (const role of ['fugitive', 'detective', null]) {
      expect(ok(ChooseRolePayloadSchema, { role })).toBe(true)
    }
    expect(ok(ChooseRolePayloadSchema, { role: 'police' })).toBe(false)
  })

  it('configurar a sala leva a configuração inteira', () => {
    expect(
      ok(UpdateSettingsPayloadSchema, { mapId: 'rio-de-janeiro', detectives: 4, police: 0 }),
    ).toBe(true)
    expect(ok(UpdateSettingsPayloadSchema, { mapId: 'rio-de-janeiro' })).toBe(false)
  })

  it('iniciar não leva nada', () => {
    expect(ok(StartPayloadSchema, {})).toBe(true)
    expect(ok(StartPayloadSchema, { fugitive: 1 })).toBe(false)
  })

  it('os lances são os comandos de jogada do domínio', () => {
    const move = { to: 2, ticket: 'taxi' }
    expect(ok(MovePayloadSchema, { type: 'MoveFugitive', move })).toBe(true)
    expect(ok(MovePayloadSchema, { type: 'DoubleMoveFugitive', first: move, second: move })).toBe(
      true,
    )
    expect(ok(MovePayloadSchema, { type: 'MoveDetective', detectiveId: 'detective-1', move })).toBe(
      true,
    )
  })

  it('recusa comandos que não são lances e lances malformados', () => {
    expect(ok(MovePayloadSchema, { type: 'StartGame', fugitive: 1 })).toBe(false)
    expect(ok(MovePayloadSchema, { type: 'MoveFugitive', move: { to: 2, ticket: 'boat' } })).toBe(
      false,
    )
    expect(ok(MovePayloadSchema, { type: 'MoveFugitive', move: { to: -1, ticket: 'taxi' } })).toBe(
      false,
    )
    expect(
      ok(MovePayloadSchema, { type: 'MoveFugitive', move: { to: 2, ticket: 'taxi' }, extra: 1 }),
    ).toBe(false)
  })
})

describe('Socket: resposta (ack)', () => {
  it('é sucesso ou um erro com código', () => {
    expect(ok(AckSchema, { ok: true })).toBe(true)
    expect(ok(AckSchema, { ok: false, error: { code: 'not-your-turn' } })).toBe(true)
    expect(ok(AckSchema, { ok: false })).toBe(false)
  })
})
