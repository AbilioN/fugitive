import { drawValues, fixedClock, scriptedRandom } from '@foragido/application/testing'
import { tinyCity } from '@foragido/domain/testing'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { eventually, startServer, type TestServer } from '../testing/realtime'

const settings = { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 }

let server: TestServer
let random: ReturnType<typeof scriptedRandom>
beforeEach(async () => {
  random = scriptedRandom()
  // Relógio fixo: o tempo restante da vez vai na visão e não pode mudar entre a queda e a volta.
  server = await startServer({ random, clock: fixedClock(1_000) })
})
afterEach(async () => {
  await server.close()
})

/** Ana controla os dois detetives e Bia é o fugitivo; Bia já jogou a rodada 1. */
async function midGame() {
  const host = await server.createRoom('Ana', settings)
  const guest = await server.joinRoom(host.roomCode, 'Bia')
  const ana = await server.connect(host.token)
  const bia = await server.connect(guest.token)
  await ana.request('room:choose-role', { role: 'detective' })
  await bia.request('room:choose-role', { role: 'fugitive' })
  random.push(...drawValues(tinyCity().startStations, [1, 9, 12]))
  await ana.request('room:start', {})
  await bia.request('game:move', { type: 'MoveFugitive', move: { to: 2, ticket: 'taxi' } })
  await eventually(() => ana.latest('game:state')?.version === 2)
  return { host, ana, bia }
}

describe('Reconexão', () => {
  it('quem cai volta com o mesmo token e recebe a sala e o estado atual da partida', async () => {
    const { host, ana, bia } = await midGame()
    const before = ana.latest('game:state')
    ana.close()
    await eventually(() => bia.latest('room:state')?.players[0]?.connected === false)

    const back = await server.connect(host.token)

    const room = await eventually(() => back.latest('room:state'))
    expect(room.status).toBe('playing')
    expect(room.players[0]?.connected).toBe(true)
    const state = await eventually(() => back.latest('game:state'))
    expect(state).toEqual({ version: 2, view: before?.view, events: [] })
  })

  it('os outros jogadores veem a volta', async () => {
    const { host, ana, bia } = await midGame()
    ana.close()
    await eventually(() => bia.latest('room:state')?.players[0]?.connected === false)

    await server.connect(host.token)

    expect(await eventually(() => bia.latest('room:state')?.players[0]?.connected)).toBe(true)
  })

  it('depois de voltar, o jogador continua a partida de onde parou', async () => {
    const { host, ana, bia } = await midGame()
    ana.close()
    const back = await server.connect(host.token)
    await eventually(() => back.latest('game:state'))

    expect(
      await back.request('game:move', {
        type: 'MoveDetective',
        detectiveId: 'detective-1',
        move: { to: 10, ticket: 'taxi' },
      }),
    ).toEqual({ ok: true })
    expect(await eventually(() => bia.latest('game:state')?.version === 3)).toBe(true)
  })
})
