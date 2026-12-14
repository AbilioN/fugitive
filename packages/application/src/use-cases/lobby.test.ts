import { describe, expect, it } from 'vitest'
import { anApplication, sessionOf, unwrap, type TestApplication } from '../testing/harness'

const settings = { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 }

async function twoPlayers(t: TestApplication) {
  const host = unwrap(await t.app.createRoom({ nickname: 'Ana', settings }))
  const guest = unwrap(await t.app.joinRoom({ roomCode: host.roomCode, nickname: 'Bia' }))
  t.publisher.notifications.length = 0
  return { host: sessionOf(host), guest: sessionOf(guest) }
}

describe('Lobby', () => {
  it('o jogador escolhe o papel, e a sala é avisada', async () => {
    const t = anApplication()
    const { guest } = await twoPlayers(t)

    expect(await t.app.chooseRole(guest, 'fugitive')).toEqual({ ok: true, value: undefined })
    expect((await t.rooms.get(guest.roomCode))?.room.players[1]?.role).toBe('fugitive')
    expect(t.publisher.notifications).toEqual([{ type: 'RoomChanged', roomCode: guest.roomCode }])
  })

  it('uma escolha recusada não muda nada nem avisa ninguém', async () => {
    const t = anApplication()
    const { host, guest } = await twoPlayers(t)
    await t.app.chooseRole(host, 'fugitive')
    t.publisher.notifications.length = 0

    expect(await t.app.chooseRole(guest, 'fugitive')).toEqual({
      ok: false,
      error: { type: 'RoleUnavailable', role: 'fugitive' },
    })
    expect(t.publisher.notifications).toEqual([])
  })

  it('o anfitrião muda a configuração', async () => {
    const t = anApplication()
    const { host } = await twoPlayers(t)
    const changed = {
      mapId: 'tiny-city',
      detectives: 5,
      police: 1,
      deduction: true,
      turnSeconds: 60,
    }

    expect(await t.app.updateSettings(host, changed)).toEqual({ ok: true, value: undefined })
    expect((await t.rooms.get(host.roomCode))?.room.settings).toEqual(changed)
  })

  it('a configuração só aceita mapas do catálogo', async () => {
    const t = anApplication()
    const { host } = await twoPlayers(t)

    expect(await t.app.updateSettings(host, { ...settings, mapId: 'atlantida' })).toEqual({
      ok: false,
      error: { type: 'MapNotFound' },
    })
  })

  it('só o anfitrião configura', async () => {
    const t = anApplication()
    const { guest } = await twoPlayers(t)

    expect(await t.app.updateSettings(guest, settings)).toEqual({
      ok: false,
      error: { type: 'NotHost' },
    })
  })

  it('cada jogador consulta a visão pública da sala', async () => {
    const t = anApplication()
    const { host, guest } = await twoPlayers(t)

    expect(await t.app.roomView(guest)).toEqual({
      ok: true,
      value: {
        code: host.roomCode,
        hostId: host.playerId,
        settings,
        players: [
          { id: host.playerId, nickname: 'Ana', role: null, connected: false, bot: null },
          { id: guest.playerId, nickname: 'Bia', role: null, connected: false, bot: null },
        ],
        status: 'lobby',
        assignment: null,
      },
    })
  })

  it('a visão de uma sala que não existe mais é recusada', async () => {
    const t = anApplication()

    expect(await t.app.roomView({ roomCode: 'ZZZZZZ', playerId: 'id-1' })).toEqual({
      ok: false,
      error: { type: 'RoomNotFound' },
    })
  })
})
