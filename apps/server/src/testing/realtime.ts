import type { AddressInfo } from 'node:net'
import {
  JoinedResponseSchema,
  type Ack,
  type ClientToServerEvents,
  type JoinedResponse,
  type RoomSettingsDto,
  type ServerToClientEvents,
} from '@foragido/contracts'
import { io, type Socket } from 'socket.io-client'
import { buildApp, type AppConfig } from '../app'
import { FIXTURE_MAPS_DIR } from './fixtures'

export type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>

type ServerEvent = keyof ServerToClientEvents
/** O payload de um evento do servidor, como o contrato o descreve. */
export type Payload<E extends ServerEvent> = Parameters<ServerToClientEvents[E]>[0]

/** Tudo o que um cliente recebeu: eventos do servidor e respostas (acks) aos seus pedidos. */
export interface Frame {
  readonly kind: 'event' | 'ack'
  readonly name: string
  readonly payload: unknown
}

export interface TestClient {
  readonly socket: ClientSocket
  readonly frames: Frame[]
  /** Envia um pedido e espera o ack, que também fica gravado em `frames`. */
  request(event: keyof ClientToServerEvents, payload: unknown): Promise<Ack>
  /** O último payload recebido do evento. */
  latest<E extends ServerEvent>(event: E): Payload<E> | undefined
  /** Os payloads recebidos do evento, em ordem. */
  received<E extends ServerEvent>(event: E): Payload<E>[]
  close(): void
}

/** Espera até `check` devolver algo (ou `true`); falha depois de `timeoutMs`. */
export async function eventually<T>(
  check: () => T | undefined | false | Promise<T | undefined | false>,
  timeoutMs = 2_000,
): Promise<T> {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    const value = await check()
    if (value !== undefined && value !== false) return value
    if (Date.now() > deadline) throw new Error('A condição esperada não aconteceu a tempo.')
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
}

/** Um servidor de verdade numa porta efêmera, com o catálogo de mapas de teste. */
export async function startServer(config: AppConfig = {}) {
  const app = buildApp({ mapsDir: FIXTURE_MAPS_DIR, ...config })
  await app.listen({ port: 0, host: '127.0.0.1' })
  const url = `http://127.0.0.1:${String((app.server.address() as AddressInfo).port)}`
  const clients: TestClient[] = []

  async function post(path: string, body: unknown): Promise<JoinedResponse> {
    const response = await fetch(`${url}${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (response.status !== 201) {
      throw new Error(`${path}: ${String(response.status)} ${await response.text()}`)
    }
    return JoinedResponseSchema.parse(await response.json())
  }

  function open(auth: Record<string, unknown>): ClientSocket {
    return io(url, { auth, transports: ['websocket'], reconnection: false, forceNew: true })
  }

  return {
    app,
    url,
    createRoom: (nickname: string, settings: RoomSettingsDto) =>
      post('/rooms', { nickname, settings }),
    joinRoom: (roomCode: string, nickname: string) =>
      post(`/rooms/${roomCode}/players`, { nickname }),

    /** Conecta com o token e devolve o cliente; falha com a mensagem do `connect_error`. */
    connect(token: string): Promise<TestClient> {
      const socket = open({ token })
      const frames: Frame[] = []
      socket.onAny((name: string, payload: unknown) => {
        frames.push({ kind: 'event', name, payload })
      })
      const client: TestClient = {
        socket,
        frames,
        async request(event, payload) {
          const ack = (await socket.timeout(2_000).emitWithAck(event, payload as never)) as Ack
          frames.push({ kind: 'ack', name: event, payload: ack })
          return ack
        },
        latest: (event) => client.received(event).at(-1),
        received: <E extends ServerEvent>(event: E) =>
          frames
            .filter((frame) => frame.kind === 'event' && frame.name === event)
            .map((frame) => frame.payload as Payload<E>),
        close: () => socket.disconnect(),
      }
      clients.push(client)
      return new Promise((resolve, reject) => {
        socket.once('connect', () => {
          resolve(client)
        })
        socket.once('connect_error', reject)
      })
    },

    /** Tenta conectar com um `auth` qualquer e devolve a mensagem de recusa. */
    refusal(auth: Record<string, unknown>): Promise<string> {
      const socket = open(auth)
      return new Promise((resolve, reject) => {
        socket.once('connect', () => {
          socket.disconnect()
          reject(new Error('A conexão deveria ter sido recusada.'))
        })
        socket.once('connect_error', (error) => {
          socket.disconnect()
          resolve(error.message)
        })
      })
    },

    async close() {
      for (const client of clients) client.close()
      await app.close()
    },
  }
}

export type TestServer = Awaited<ReturnType<typeof startServer>>
