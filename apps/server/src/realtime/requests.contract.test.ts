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
  server = await startServer({ random })
})
afterEach(async () => {
  await server.close()
})

/** Ana (anfitriã) e Bia conectadas ao lobby. */
async function lobby() {
  const host = await server.createRoom('Ana', settings)
  const guest = await server.joinRoom(host.roomCode, 'Bia')
  const ana = await server.connect(host.token)
  const bia = await server.connect(guest.token)
  await eventually(() => ana.latest('room:state')?.players.every((player) => player.connected))
  return { ana, bia }
}

/** Ana controla os dois detetives (estações 9 e 12) e Bia é o fugitivo (estação 1). */
async function started() {
  const { ana, bia } = await lobby()
  await ana.request('room:choose-role', { role: 'detective' })
  await bia.request('room:choose-role', { role: 'fugitive' })
  random.push(...drawValues(tinyCity().startStations, [1, 9, 12]))
  expect(await ana.request('room:start', {})).toEqual({ ok: true })
  await eventually(() => ana.latest('game:state') && bia.latest('game:state'))
  return { ana, bia }
}

const detectiveState = (client: TestClient) =>
  DetectiveGameStateSchema.parse(client.latest('game:state'))
const fugitiveState = (client: TestClient) =>
  FugitiveGameStateSchema.parse(client.latest('game:state'))

describe('Pedidos de lobby', () => {
  it('escolher papel responde no ack, e a sala inteira vê', async () => {
    const { ana, bia } = await lobby()

    expect(await bia.request('room:choose-role', { role: 'fugitive' })).toEqual({ ok: true })
    expect(await eventually(() => ana.latest('room:state')?.players[1]?.role === 'fugitive')).toBe(
      true,
    )
  })

  it('o anfitrião configura a sala', async () => {
    const { ana, bia } = await lobby()
    const changed = {
      mapId: 'tiny-city',
      detectives: 4,
      police: 1,
      deduction: true,
      turnSeconds: 60,
    }

    expect(await ana.request('room:update-settings', changed)).toEqual({ ok: true })
    expect(await eventually(() => bia.latest('room:state')?.settings.detectives === 4)).toBe(true)
  })

  it('um pedido fora do contrato recebe bad-request', async () => {
    const { bia } = await lobby()

    expect(await bia.request('room:choose-role', { role: 'police' })).toEqual({
      ok: false,
      error: { code: 'bad-request' },
    })
    expect(await bia.request('room:start', { fugitive: 1 })).toEqual({
      ok: false,
      error: { code: 'bad-request' },
    })
  })

  it('os erros das regras chegam no ack, com o código do contrato', async () => {
    const { bia } = await lobby()

    expect(await bia.request('room:start', {})).toEqual({
      ok: false,
      error: { code: 'not-host' },
    })
  })

  it('um pedido sem ack não derruba a conexão', async () => {
    const { ana, bia } = await lobby()
    const emit = bia.socket.emit.bind(bia.socket) as (event: string, payload: unknown) => void
    emit('room:choose-role', { role: 'detective' })

    expect(await eventually(() => ana.latest('room:state')?.players[1]?.role === 'detective')).toBe(
      true,
    )
    expect(await bia.request('room:choose-role', { role: 'fugitive' })).toEqual({ ok: true })
  })
})

describe('Partida', () => {
  it('ao iniciar, cada jogador recebe a visão do seu papel', async () => {
    const { ana, bia } = await started()

    const detective = detectiveState(ana)
    expect(detective.view.role).toBe('detective')
    expect(detective.view.controlledPieces).toEqual(['detective-1', 'detective-2'])
    expect(detective.events[0]).not.toHaveProperty('fugitiveStation')

    const fugitive = fugitiveState(bia)
    expect(fugitive.view.fugitive.station).toBe(1)
    expect(fugitive.events[0]).toMatchObject({ type: 'GameStarted', fugitiveStation: 1 })
  })

  it('o lance do fugitivo chega aos detetives sem o destino', async () => {
    const { ana, bia } = await started()

    const move = { type: 'MoveFugitive', move: { to: 2, ticket: 'taxi' } }
    expect(await bia.request('game:move', move)).toEqual({ ok: true })

    await eventually(() => ana.latest('game:state')?.version === 2)
    expect(detectiveState(ana).events).toEqual([
      { type: 'FugitiveMoved', round: 1, ticket: 'taxi' },
    ])
    await eventually(() => bia.latest('game:state')?.version === 2)
    expect(fugitiveState(bia).events).toEqual([
      { type: 'FugitiveMoved', round: 1, ticket: 'taxi', to: 2 },
    ])
  })

  it('o detetive joga com as peças dele', async () => {
    const { ana, bia } = await started()
    await bia.request('game:move', { type: 'MoveFugitive', move: { to: 2, ticket: 'taxi' } })

    expect(
      await ana.request('game:move', {
        type: 'MoveDetective',
        detectiveId: 'detective-1',
        move: { to: 10, ticket: 'taxi' },
      }),
    ).toEqual({ ok: true })
    expect(await eventually(() => bia.latest('game:state')?.view.pieces[0]?.station === 10)).toBe(
      true,
    )
  })

  it('ninguém move uma peça que não controla', async () => {
    const { ana } = await started()

    expect(
      await ana.request('game:move', { type: 'MoveFugitive', move: { to: 2, ticket: 'taxi' } }),
    ).toEqual({ ok: false, error: { code: 'not-your-piece' } })
  })

  it('lance ilegal é recusado com o motivo', async () => {
    const { bia } = await started()

    expect(
      await bia.request('game:move', { type: 'MoveFugitive', move: { to: 24, ticket: 'taxi' } }),
    ).toEqual({ ok: false, error: { code: 'illegal-move', detail: 'no-connection' } })
  })
})
