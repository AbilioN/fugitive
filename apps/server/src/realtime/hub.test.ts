import { projectGame, type Application, type GameUpdate } from '@foragido/application'
import { ok, type Assignment } from '@foragido/domain'
import { moveFugitive, play, tinyCity } from '@foragido/domain/testing'
import { gameDecider, initialState, BASE_RULES, stationId } from '@foragido/domain'
import type { FastifyBaseLogger } from 'fastify'
import { describe, expect, it, vi } from 'vitest'
import { realtimeHub, type ForagidoServer, type ForagidoSocket } from './hub'

const assignment: Assignment = {
  fugitive: 'p2',
  pieces: [
    { pieceId: 'detective-1', kind: 'detective', controller: 'p1' },
    { pieceId: 'detective-2', kind: 'detective', controller: 'p1' },
  ],
}

const { events } = play(
  gameDecider(tinyCity()),
  initialState,
  {
    type: 'StartGame',
    rules: BASE_RULES,
    fugitive: stationId(1),
    detectives: [
      { id: 'detective-1', kind: 'detective', station: stationId(9) },
      { id: 'detective-2', kind: 'detective', station: stationId(12) },
    ],
  },
  moveFugitive(2, 'taxi'),
)

const roomView = {
  code: 'ABC234',
  hostId: 'p1',
  settings: { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 },
  players: [
    { id: 'p1', nickname: 'Ana', role: 'detective' as const, connected: true, bot: null },
    { id: 'p2', nickname: 'Bia', role: 'fugitive' as const, connected: true, bot: null },
  ],
  status: 'playing' as const,
  assignment,
}

/** Uma aplicação com uma projeção defeituosa: todo mundo recebe a visão do fugitivo. */
const leakyApplication = {
  roomView: () => Promise.resolve(ok(roomView)),
  gameUpdate: (): Promise<{ ok: true; value: GameUpdate }> => {
    const view = projectGame({
      gameId: 'game-1',
      events,
      assignment,
      playerId: 'p2',
      graph: tinyCity(),
      deduction: true,
      timer: null,
    })
    if (view.role !== 'fugitive') throw new Error('esperava a visão do fugitivo')
    return Promise.resolve(ok({ version: events.length, view, events: [] }))
  },
} as unknown as Application

function aSocket(playerId: string) {
  const emit = vi.fn()
  const socket = { id: playerId, data: { session: { roomCode: 'ABC234', playerId } }, emit }
  return { socket: socket as unknown as ForagidoSocket, emit }
}

function aServer(...sockets: ForagidoSocket[]): ForagidoServer {
  const byId = new Map(sockets.map((socket) => [socket.id, socket]))
  return {
    in: () => ({ fetchSockets: () => Promise.resolve(sockets.map(({ id }) => ({ id }))) }),
    sockets: { sockets: byId },
  } as unknown as ForagidoServer
}

const silentLog = { error: vi.fn() } as unknown as FastifyBaseLogger

const settle = () => new Promise((resolve) => setTimeout(resolve, 20))

describe('Hub de tempo real', () => {
  it('se uma projeção errar, a visão do fugitivo é barrada para o detetive e os outros recebem a deles', async () => {
    const detective = aSocket('p1')
    const fugitive = aSocket('p2')
    const hub = realtimeHub(silentLog)
    hub.attach(aServer(detective.socket, fugitive.socket), leakyApplication)

    hub.publish({ type: 'GameChanged', roomCode: 'ABC234', from: 0 })
    await settle()

    expect(detective.emit).not.toHaveBeenCalled()
    expect(fugitive.emit).toHaveBeenCalledWith('game:state', expect.anything())
  })

  it('o snapshot de quem conecta traz só a partida: a sala chega pela notificação de presença', async () => {
    const fugitive = aSocket('p2')
    const hub = realtimeHub(silentLog)
    hub.attach(aServer(fugitive.socket), leakyApplication)

    hub.snapshot(fugitive.socket)
    await settle()

    expect(fugitive.emit.mock.calls.map(([event]) => event as string)).toEqual(['game:state'])
  })
})
