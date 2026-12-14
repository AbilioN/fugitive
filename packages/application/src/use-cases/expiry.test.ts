import { tinyCity } from '@foragido/domain/testing'
import { describe, expect, it } from 'vitest'
import { ROOM_IDLE_TIMEOUT_MS } from '../application'
import { anApplication, sessionOf, unwrap } from '../testing/harness'
import { drawValues } from '../testing/random'

const settings = { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 }

describe('Salas ociosas', () => {
  it('ficam 30 minutos sem conexão e então são removidas, com sessões e partida', async () => {
    const t = anApplication()
    const host = unwrap(await t.app.createRoom({ nickname: 'Ana', settings }))
    const ana = sessionOf(host)
    const bia = sessionOf(unwrap(await t.app.joinRoom({ roomCode: ana.roomCode, nickname: 'Bia' })))
    unwrap(await t.app.chooseRole(ana, 'detective'))
    unwrap(await t.app.chooseRole(bia, 'fugitive'))
    t.random.push(...drawValues(tinyCity().startStations, [1, 9, 12]))
    unwrap(await t.app.startGame(ana))
    const gameId = (await t.rooms.get(ana.roomCode))?.room.gameId ?? ''

    t.clock.advance(ROOM_IDLE_TIMEOUT_MS)

    expect(await t.app.expireIdleRooms()).toEqual([ana.roomCode])
    expect(await t.rooms.get(ana.roomCode)).toBeUndefined()
    expect(await t.app.authenticate(host.token)).toEqual({
      ok: false,
      error: { type: 'InvalidSession' },
    })
    expect(await t.games.load(gameId)).toEqual([])
  })

  it('antes do prazo, a sala fica', async () => {
    const t = anApplication()
    const { roomCode } = unwrap(await t.app.createRoom({ nickname: 'Ana', settings }))
    t.clock.advance(ROOM_IDLE_TIMEOUT_MS - 1)

    expect(await t.app.expireIdleRooms()).toEqual([])
    expect(await t.rooms.get(roomCode)).toBeDefined()
  })

  it('sala com alguém conectado nunca expira', async () => {
    const t = anApplication()
    const ana = sessionOf(unwrap(await t.app.createRoom({ nickname: 'Ana', settings })))
    unwrap(await t.app.connect(ana))
    t.clock.advance(10 * ROOM_IDLE_TIMEOUT_MS)

    expect(await t.app.expireIdleRooms()).toEqual([])
  })

  it('o prazo recomeça quando o último jogador cai', async () => {
    const t = anApplication()
    const ana = sessionOf(unwrap(await t.app.createRoom({ nickname: 'Ana', settings })))
    unwrap(await t.app.connect(ana))
    t.clock.advance(ROOM_IDLE_TIMEOUT_MS)
    unwrap(await t.app.disconnect(ana))
    t.clock.advance(ROOM_IDLE_TIMEOUT_MS - 1)

    expect(await t.app.expireIdleRooms()).toEqual([])
  })
})
