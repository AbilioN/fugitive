import { RoomViewSchema, type RoomViewDto } from '@foragido/contracts'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { eventually, startServer, type TestServer } from '../testing/realtime'

const settings = { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 }

let server: TestServer
beforeEach(async () => {
  server = await startServer()
})
afterEach(async () => {
  await server.close()
})

const presence = (room: RoomViewDto | undefined) =>
  room?.players.map((player) => `${player.nickname}:${player.connected ? 'on' : 'off'}`)

describe('Conexão de tempo real', () => {
  it('sem token, ou com um token que não existe, a conexão é recusada', async () => {
    expect(await server.refusal({})).toBe('unauthorized')
    expect(await server.refusal({ token: 'token-falso' })).toBe('unauthorized')
  })

  it('ao conectar, o jogador recebe a sala e aparece presente', async () => {
    const host = await server.createRoom('Ana', settings)
    const ana = await server.connect(host.token)

    const room = await eventually(() => ana.latest('room:state'))

    expect(RoomViewSchema.parse(room).code).toBe(host.roomCode)
    expect(presence(room)).toEqual(['Ana:on'])
  })

  it('todos veem quem entra e quem cai', async () => {
    const host = await server.createRoom('Ana', settings)
    const guest = await server.joinRoom(host.roomCode, 'Bia')
    const ana = await server.connect(host.token)
    const bia = await server.connect(guest.token)

    await eventually(() => presence(ana.latest('room:state'))?.join() === 'Ana:on,Bia:on')
    bia.close()

    expect(
      await eventually(() => presence(ana.latest('room:state'))?.join() === 'Ana:on,Bia:off'),
    ).toBe(true)
  })

  it('com duas abas abertas, o jogador só cai quando a última fecha', async () => {
    const host = await server.createRoom('Ana', settings)
    const guest = await server.joinRoom(host.roomCode, 'Bia')
    const ana = await server.connect(host.token)
    const firstTab = await server.connect(guest.token)
    const secondTab = await server.connect(guest.token)
    await eventually(() => presence(ana.latest('room:state'))?.join() === 'Ana:on,Bia:on')
    const updates = ana.received('room:state').length

    firstTab.close()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(presence(ana.latest('room:state'))).toEqual(['Ana:on', 'Bia:on'])

    secondTab.close()
    await eventually(() => presence(ana.latest('room:state'))?.join() === 'Ana:on,Bia:off')
    expect(ana.received('room:state').length).toBeGreaterThan(updates)
  })

  it('todo estado de sala enviado respeita o contrato', async () => {
    const host = await server.createRoom('Ana', settings)
    const guest = await server.joinRoom(host.roomCode, 'Bia')
    const ana = await server.connect(host.token)
    await server.connect(guest.token)
    await eventually(() => presence(ana.latest('room:state'))?.join() === 'Ana:on,Bia:on')

    for (const room of ana.received('room:state')) {
      expect(RoomViewSchema.safeParse(room).success).toBe(true)
    }
  })
})
