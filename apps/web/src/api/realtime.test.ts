import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeSocket } from '../testing/socket'
import { aFugitiveView, aRoom, detectiveState, fugitiveState } from '../testing/views'
import { connectSocket, REQUEST_TIMEOUT_MS, type ConnectionHandlers } from './realtime'

const sockets: FakeSocket[] = []
const { io } = vi.hoisted(() => ({ io: vi.fn() }))
vi.mock('socket.io-client', () => ({ io }))

function handlers() {
  return {
    room: vi.fn<ConnectionHandlers['room']>(),
    game: vi.fn<ConnectionHandlers['game']>(),
    status: vi.fn<ConnectionHandlers['status']>(),
  }
}

function open() {
  const on = handlers()
  const connection = connectSocket()('token-ana', on)
  const socket = sockets.at(-1)
  if (!socket) throw new Error('o socket não foi aberto')
  return { on, connection, socket }
}

beforeEach(() => {
  io.mockImplementation(() => {
    const socket = new FakeSocket()
    sockets.push(socket)
    return socket
  })
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  sockets.length = 0
  vi.restoreAllMocks()
})

describe('Conexão de tempo real do cliente', () => {
  it('abre o socket com o token da sessão no handshake', () => {
    open()

    expect(io).toHaveBeenCalledWith(expect.objectContaining({ auth: { token: 'token-ana' } }))
  })

  it('avisa quando está conectando, online, reconectando e fechada', () => {
    const { on, connection, socket } = open()

    socket.fire('connect')
    socket.fire('disconnect', 'transport close')
    socket.fire('connect')
    connection.close()
    socket.fire('disconnect', 'io client disconnect')

    expect(on.status.mock.calls.map(([status]) => status)).toEqual([
      'connecting',
      'online',
      'reconnecting',
      'online',
      'closed',
    ])
  })

  it('token recusado: avisa "unauthorized" e para de tentar', () => {
    const { on, socket } = open()

    socket.fire('connect_error', new Error('unauthorized'))

    expect(on.status).toHaveBeenLastCalledWith('unauthorized')
    expect(socket.active).toBe(false)
  })

  it('servidor fora do ar: continua tentando', () => {
    const { on, socket } = open()

    socket.fire('connect_error', new Error('xhr poll error'))

    expect(on.status).toHaveBeenLastCalledWith('reconnecting')
  })

  it('se o servidor derrubar a conexão, volta a conectar', () => {
    const { on, socket } = open()
    socket.fire('connect')
    const connect = vi.spyOn(socket, 'connect')

    socket.fire('disconnect', 'io server disconnect')

    expect(connect).toHaveBeenCalled()
    expect(on.status).toHaveBeenLastCalledWith('reconnecting')
  })

  it('o estado da sala e o da partida passam pelo contrato antes de chegar ao jogo', () => {
    const { on, socket } = open()

    socket.fire('room:state', aRoom())
    socket.fire('game:state', fugitiveState())
    socket.fire('game:state', detectiveState())

    expect(on.room).toHaveBeenCalledWith(aRoom())
    expect(on.game.mock.calls.map(([state]) => state.view.role)).toEqual(['fugitive', 'detective'])
  })

  it('uma mensagem fora do contrato é ignorada', () => {
    const { on, socket } = open()
    const leaky = { ...aFugitiveView(), role: 'detective' }

    socket.fire('room:state', { ...aRoom(), extra: true })
    socket.fire('game:state', { version: 1, view: leaky, events: [] })

    expect(on.room).not.toHaveBeenCalled()
    expect(on.game).not.toHaveBeenCalled()
    expect(console.error).toHaveBeenCalledTimes(2)
  })

  it('um pedido é enviado com prazo e resolvido pelo ack', async () => {
    const { connection, socket } = open()

    const accepted = connection.request('room:choose-role', { role: 'fugitive' })
    socket.reply({ ok: true })
    const refused = connection.request('room:start', {})
    socket.reply({ ok: false, error: { code: 'not-ready', detail: 'no-fugitive' } })

    expect(await accepted).toEqual({ ok: true, value: undefined })
    expect(await refused).toEqual({
      ok: false,
      error: { code: 'not-ready', detail: 'no-fugitive' },
    })
    expect(socket.emitted).toEqual([
      { event: 'room:choose-role', payload: { role: 'fugitive' }, timeoutMs: REQUEST_TIMEOUT_MS },
      { event: 'room:start', payload: {}, timeoutMs: REQUEST_TIMEOUT_MS },
    ])
  })

  it('sem resposta no prazo, o pedido falha com "network"; um ack fora do contrato, com "bad-response"', async () => {
    const { connection, socket } = open()

    const late = connection.request('room:start', {})
    socket.expire()
    const odd = connection.request('room:start', {})
    socket.reply({ ok: 'talvez' })

    expect(await late).toEqual({ ok: false, error: { code: 'network' } })
    expect(await odd).toEqual({ ok: false, error: { code: 'bad-response' } })
  })
})
