import { describe, expect, it } from 'vitest'
import { anApplication, sessionOf, unwrap, type TestApplication } from '../testing/harness'

const settings = { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 }

async function twoPlayers(t: TestApplication) {
  const host = unwrap(await t.app.createRoom({ nickname: 'Ana', settings }))
  const guest = unwrap(await t.app.joinRoom({ roomCode: host.roomCode, nickname: 'Bia' }))
  t.publisher.notifications.length = 0
  return { host: sessionOf(host), guest: sessionOf(guest) }
}

const connected = async (t: TestApplication, code: string) =>
  (await t.rooms.get(code))?.room.players.map((player) => player.connected)

describe('Presença na sala', () => {
  it('conectar pelo tempo real marca o jogador como presente e avisa a sala', async () => {
    const t = anApplication()
    const { host } = await twoPlayers(t)

    expect(await t.app.connect(host)).toEqual({ ok: true, value: undefined })
    expect(await connected(t, host.roomCode)).toEqual([true, false])
    expect(t.publisher.notifications).toEqual([{ type: 'RoomChanged', roomCode: host.roomCode }])
  })

  it('a sala deixa de estar ociosa quando alguém conecta', async () => {
    const t = anApplication()
    const { host } = await twoPlayers(t)
    await t.app.connect(host)

    expect((await t.rooms.get(host.roomCode))?.idleSince).toBeNull()
  })

  it('cair marca o jogador como ausente, para os outros verem', async () => {
    const t = anApplication()
    const { host, guest } = await twoPlayers(t)
    await t.app.connect(host)
    await t.app.connect(guest)
    t.publisher.notifications.length = 0

    await t.app.disconnect(guest)

    expect(await connected(t, host.roomCode)).toEqual([true, false])
    expect((await t.rooms.get(host.roomCode))?.idleSince).toBeNull()
    expect(t.publisher.notifications).toEqual([{ type: 'RoomChanged', roomCode: host.roomCode }])
  })

  it('quando o último jogador cai, a sala fica ociosa a partir desse instante', async () => {
    const t = anApplication()
    const { host } = await twoPlayers(t)
    await t.app.connect(host)
    t.clock.advance(60_000)

    await t.app.disconnect(host)

    expect((await t.rooms.get(host.roomCode))?.idleSince).toBe(61_000)
  })

  it('uma sessão de sala que não existe mais é recusada', async () => {
    const t = anApplication()

    expect(await t.app.connect({ roomCode: 'ZZZZZZ', playerId: 'id-1' })).toEqual({
      ok: false,
      error: { type: 'RoomNotFound' },
    })
  })
})
