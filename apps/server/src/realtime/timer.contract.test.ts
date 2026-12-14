import { drawValues, fixedClock, scriptedRandom } from '@foragido/application/testing'
import { tinyCity } from '@foragido/domain/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { eventually, startServer, type TestServer } from '../testing/realtime'
import { manualTimers } from '../testing/timers'

const settings = { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 }

let server: TestServer | undefined
afterEach(async () => {
  await server?.close()
})

/** Ana controla os dois detetives e Bia é o fugitivo, que começa em 1. O tempo é manual. */
async function started(turnSeconds = 60) {
  const random = scriptedRandom()
  const clock = fixedClock(1_000)
  const timers = manualTimers()
  server = await startServer({ random, clock, timers })
  const host = await server.createRoom('Ana', { ...settings, turnSeconds })
  const guest = await server.joinRoom(host.roomCode, 'Bia')
  const ana = await server.connect(host.token)
  const bia = await server.connect(guest.token)
  await ana.request('room:choose-role', { role: 'detective' })
  await bia.request('room:choose-role', { role: 'fugitive' })
  random.push(...drawValues(tinyCity().startStations, [1, 9, 12]))
  await ana.request('room:start', {})
  await eventually(() => ana.latest('game:state')?.version === 1)
  return { ana, bia, clock, timers }
}

describe('Tempo da vez em tempo real', () => {
  it('as visões trazem o tempo da vez', async () => {
    const { ana, bia } = await started()

    expect(ana.latest('game:state')?.view.timer).toEqual({ seconds: 60, leftMs: 60_000 })
    const fugitive = await eventually(() => bia.latest('game:state'))
    expect(fugitive.view.timer).toEqual({ seconds: 60, leftMs: 60_000 })
  })

  it('o tempo esgota e o servidor joga pelo jogador', async () => {
    const { ana, bia, clock, timers } = await started()
    await eventually(() => timers.pending().includes(60_000))

    clock.advance(60_000)
    timers.runAll()

    const state = await eventually(() => {
      const latest = ana.latest('game:state')
      return latest && latest.version > 1 ? latest : undefined
    })
    expect(state.events[0]).toMatchObject({ type: 'FugitiveMoved', round: 1 })
    expect(state.events[0]).not.toHaveProperty('to')
    expect(state.view.turn).toEqual({ actor: 'detective', pieceId: 'detective-1' })
    const moved = await eventually(() => {
      const station = bia.latest('game:state')?.view
      return station?.role === 'fugitive' && station.fugitive.station !== 1 ? station : undefined
    })
    expect(moved.fugitive.station).not.toBe(1)
  })

  it('quem joga a tempo troca o prazo: o antigo não vale mais', async () => {
    const { ana, bia, clock, timers } = await started()
    await eventually(() => timers.pending().length === 1)
    clock.advance(30_000)

    await bia.request('game:move', { type: 'MoveFugitive', move: { to: 2, ticket: 'taxi' } })
    await eventually(() => ana.latest('game:state')?.version === 2)
    await eventually(() => timers.pending().length === 1 && timers.pending()[0] === 60_000)
    clock.advance(30_000)
    timers.runAll()

    await eventually(() => timers.pending()[0] === 30_000)
    expect(ana.latest('game:state')?.version).toBe(2)
  })

  it('sem limite de tempo, nada é agendado', async () => {
    const { ana, timers } = await started(0)

    expect(ana.latest('game:state')?.view.timer).toBeNull()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(timers.pending()).toEqual([])
  })
})
