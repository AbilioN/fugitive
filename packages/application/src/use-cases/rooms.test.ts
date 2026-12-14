import { isRoomCode, ROOM_LIMITS } from '@foragido/domain'
import { describe, expect, it } from 'vitest'
import { anApplication, unwrap } from '../testing/harness'
import { codeValues } from '../testing/random'

const settings = { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 }

describe('Criar sala', () => {
  it('cria a sala com um código de convite e devolve a sessão do anfitrião', async () => {
    const { app, rooms } = anApplication()

    const joined = unwrap(await app.createRoom({ nickname: 'Ana', settings }))

    expect(isRoomCode(joined.roomCode)).toBe(true)
    expect(joined).toMatchObject({ playerId: 'id-1', token: 'token-1' })
    expect(await rooms.get(joined.roomCode)).toMatchObject({
      room: { hostId: 'id-1', players: [{ id: 'id-1', nickname: 'Ana' }], status: 'lobby' },
      // Ninguém conectou ainda pelo tempo real: a sala nasce ociosa.
      idleSince: 1_000,
    })
  })

  it('o token do anfitrião abre a sessão dele', async () => {
    const { app } = anApplication()
    const joined = unwrap(await app.createRoom({ nickname: 'Ana', settings }))

    expect(await app.authenticate(joined.token)).toEqual({
      ok: true,
      value: { roomCode: joined.roomCode, playerId: 'id-1' },
    })
  })

  it('nunca repete o código de uma sala que já existe', async () => {
    const { app, random } = anApplication()
    const { alphabet } = ROOM_LIMITS.code
    random.push(...codeValues('AAAAAA', alphabet))
    const first = unwrap(await app.createRoom({ nickname: 'Ana', settings }))
    random.push(...codeValues('AAAAAA', alphabet), ...codeValues('BBBBBB', alphabet))
    const second = unwrap(await app.createRoom({ nickname: 'Bia', settings }))

    expect([first.roomCode, second.roomCode]).toEqual(['AAAAAA', 'BBBBBB'])
  })

  it('o mapa precisa existir no catálogo', async () => {
    const { app } = anApplication()

    expect(
      await app.createRoom({ nickname: 'Ana', settings: { ...settings, mapId: 'atlantida' } }),
    ).toEqual({ ok: false, error: { type: 'MapNotFound' } })
  })

  it('as regras de sala do domínio continuam valendo', async () => {
    const { app } = anApplication()

    expect(await app.createRoom({ nickname: ' ', settings })).toEqual({
      ok: false,
      error: { type: 'InvalidNickname' },
    })
  })
})

describe('Entrar na sala', () => {
  it('quem entra ganha a própria sessão, e os outros são avisados', async () => {
    const { app, publisher } = anApplication()
    const host = unwrap(await app.createRoom({ nickname: 'Ana', settings }))

    const guest = unwrap(await app.joinRoom({ roomCode: host.roomCode, nickname: 'Bia' }))

    expect(guest).toEqual({ roomCode: host.roomCode, playerId: 'id-2', token: 'token-2' })
    expect(await app.authenticate(guest.token)).toEqual({
      ok: true,
      value: { roomCode: host.roomCode, playerId: 'id-2' },
    })
    expect(publisher.notifications).toEqual([{ type: 'RoomChanged', roomCode: host.roomCode }])
  })

  it('o código precisa ser de uma sala existente', async () => {
    const { app } = anApplication()

    expect(await app.joinRoom({ roomCode: 'ZZZZZZ', nickname: 'Bia' })).toEqual({
      ok: false,
      error: { type: 'RoomNotFound' },
    })
  })

  it('as regras de sala do domínio continuam valendo', async () => {
    const { app } = anApplication()
    const host = unwrap(await app.createRoom({ nickname: 'Ana', settings }))

    expect(await app.joinRoom({ roomCode: host.roomCode, nickname: 'ana' })).toEqual({
      ok: false,
      error: { type: 'NicknameTaken' },
    })
  })

  it('um token desconhecido não abre sessão nenhuma', async () => {
    const { app } = anApplication()

    expect(await app.authenticate('token-falso')).toEqual({
      ok: false,
      error: { type: 'InvalidSession' },
    })
  })
})
