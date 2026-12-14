import { drawValues, scriptedRandom } from '@foragido/application/testing'
import { DetectiveGameStateSchema, FugitiveGameStateSchema } from '@foragido/contracts'
import { tinyCity } from '@foragido/domain/testing'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { eventually, startServer, type TestClient, type TestServer } from '../testing/realtime'

const settings = { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 }

let server: TestServer
let random: ReturnType<typeof scriptedRandom>
beforeEach(async () => {
  random = scriptedRandom()
  server = await startServer({ random, botDelayMs: 0 })
})
afterEach(async () => {
  await server.close()
})

/** Ana, a anfitriã, conectada ao lobby. */
async function hostedByAna() {
  const host = await server.createRoom('Ana', settings)
  const ana = await server.connect(host.token)
  await eventually(() => ana.latest('room:state')?.players[0]?.connected)
  return { ana, roomCode: host.roomCode }
}

/** Começa a partida com o fugitivo em 1 e os detetives em 17 e 18. */
async function start(ana: TestClient) {
  random.push(...drawValues(tinyCity().startStations, [1, 17, 18]))
  expect(await ana.request('room:start', {})).toEqual({ ok: true })
}

describe('Bots pelo tempo real', () => {
  it('o anfitrião adiciona um bot, e a sala mostra o bot com a dificuldade', async () => {
    const { ana } = await hostedByAna()

    expect(await ana.request('room:add-bot', { role: 'fugitive', difficulty: 'medium' })).toEqual({
      ok: true,
    })
    const bot = await eventually(() => ana.latest('room:state')?.players[1])
    expect(bot).toMatchObject({ nickname: 'Bot 1', role: 'fugitive', bot: 'medium' })
  })

  it('o anfitrião tira um bot; quem não é anfitrião não pode, e quem não é bot não sai', async () => {
    const { ana, roomCode } = await hostedByAna()
    const guest = await server.joinRoom(roomCode, 'Bia')
    const bia = await server.connect(guest.token)
    await ana.request('room:add-bot', { role: 'detective', difficulty: 'easy' })
    const bot = await eventually(() =>
      ana.latest('room:state')?.players.find((player) => player.bot !== null),
    )

    expect(await bia.request('room:add-bot', { role: 'fugitive', difficulty: 'hard' })).toEqual({
      ok: false,
      error: { code: 'not-host' },
    })
    expect(await ana.request('room:remove-bot', { playerId: guest.playerId })).toEqual({
      ok: false,
      error: { code: 'not-a-bot' },
    })
    expect(await ana.request('room:remove-bot', { playerId: bot.id })).toEqual({ ok: true })
    expect(
      await eventually(() =>
        bia.latest('room:state')?.players.every((player) => player.bot === null),
      ),
    ).toBe(true)
  })

  it('o bot fugitivo joga sozinho depois do início, e a vez passa aos detetives', async () => {
    const { ana } = await hostedByAna()
    await ana.request('room:choose-role', { role: 'detective' })
    await ana.request('room:add-bot', { role: 'fugitive', difficulty: 'hard' })
    await start(ana)

    const state = await eventually(() => {
      const latest = ana.latest('game:state')
      return latest && DetectiveGameStateSchema.parse(latest).view.log.length === 1 && latest
    })
    expect(DetectiveGameStateSchema.parse(state).view.turn).toEqual({
      actor: 'detective',
      pieceId: 'detective-1',
    })
  })

  it('os bots detetives jogam em sequência, e a vez volta para a pessoa', async () => {
    const { ana } = await hostedByAna()
    await ana.request('room:choose-role', { role: 'fugitive' })
    await ana.request('room:add-bot', { role: 'detective', difficulty: 'hard' })
    await ana.request('room:add-bot', { role: 'detective', difficulty: 'hard' })
    await start(ana)
    await eventually(() => ana.latest('game:state'))

    expect(
      await ana.request('game:move', { type: 'MoveFugitive', move: { to: 2, ticket: 'taxi' } }),
    ).toEqual({ ok: true })

    const view = await eventually(() => {
      const latest = ana.latest('game:state')
      const parsed = latest && FugitiveGameStateSchema.parse(latest).view
      return parsed?.round === 2 && parsed
    })
    expect(view.turn).toEqual({ actor: 'fugitive' })
    expect(
      view.pieces.filter((piece) => piece.kind === 'detective').map((piece) => piece.station),
    ).not.toEqual([17, 18])
  })
})
