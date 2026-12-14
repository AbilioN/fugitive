import type { Application, EventPublisher, Notification, Session } from '@foragido/application'
import {
  DetectiveGameStateSchema,
  FugitiveGameStateSchema,
  RoomViewSchema,
} from '@foragido/contracts'
import type { FastifyBaseLogger } from 'fastify'
import type { Server, Socket } from 'socket.io'
import type { ClientToServerEvents, ServerToClientEvents } from '@foragido/contracts'

/** Os pedidos do cliente chegam sem tipo garantido: cada handler valida o payload com Zod. */
export type UntrustedClientEvents = Record<keyof ClientToServerEvents, (...args: unknown[]) => void>

export interface SocketData {
  session: Session
  /** A versão da partida que este socket já recebeu. */
  gameVersion?: number
}

export type ForagidoServer = Server<
  UntrustedClientEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>
export type ForagidoSocket = Socket<
  UntrustedClientEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketData
>

/** Todos os sockets de uma sala. */
export const roomChannel = (roomCode: string) => `room:${roomCode}`
/** Todos os sockets (abas) de um jogador. */
export const playerChannel = ({ roomCode, playerId }: Session) => `player:${roomCode}:${playerId}`

/**
 * Entrega as mudanças a cada socket, com a projeção do jogador dele (ADR-0005 e ADR-0006).
 * As entregas de uma sala vão em fila, na ordem das notificações, para que cada cliente receba
 * os estados em ordem. Cada mensagem passa pelo schema estrito do papel antes de sair.
 */
export interface RealtimeHub extends EventPublisher {
  attach(io: ForagidoServer, application: Application): void
  /**
   * Envia ao socket recém-conectado o estado atual da partida, na fila da sala. A sala chega pela
   * notificação de presença (`connect`), que vem antes na mesma fila.
   */
  snapshot(socket: ForagidoSocket): void
}

export function realtimeHub(log: FastifyBaseLogger): RealtimeHub {
  let io: ForagidoServer | undefined
  let application: Application | undefined
  const queues = new Map<string, Promise<void>>()

  function enqueue(roomCode: string, task: (app: Application) => Promise<void>): void {
    const app = application
    if (!app) return
    const previous = queues.get(roomCode) ?? Promise.resolve()
    const next = previous
      .then(() => task(app))
      .catch((error: unknown) => {
        log.error({ err: error, roomCode }, 'falha ao entregar o estado da sala')
      })
    queues.set(roomCode, next)
    void next.then(() => {
      if (queues.get(roomCode) === next) queues.delete(roomCode)
    })
  }

  async function sendRoom(app: Application, socket: ForagidoSocket): Promise<void> {
    const view = await app.roomView(socket.data.session)
    if (!view.ok) return
    socket.emit('room:state', RoomViewSchema.parse(view.value))
  }

  async function sendGame(app: Application, socket: ForagidoSocket, from?: number): Promise<void> {
    const { session } = socket.data
    const update = await app.gameUpdate(session, socket.data.gameVersion ?? from)
    if (!update.ok) return
    // O papel vem da sala, e não da própria visão: se uma projeção errar e mandar a visão do
    // fugitivo a um detetive, o schema estrito do detetive barra a mensagem.
    const room = await app.roomView(session)
    const isFugitive = room.ok && room.value.assignment?.fugitive === session.playerId
    const message = isFugitive
      ? FugitiveGameStateSchema.parse(update.value)
      : DetectiveGameStateSchema.parse(update.value)
    socket.data.gameVersion = update.value.version
    socket.emit('game:state', message)
  }

  return {
    attach(server, app) {
      io = server
      application = app
    },

    publish(notification: Notification) {
      const server = io
      if (!server) return
      enqueue(notification.roomCode, async (app) => {
        const sockets = await server.in(roomChannel(notification.roomCode)).fetchSockets()
        for (const remote of sockets) {
          const socket = server.sockets.sockets.get(remote.id)
          if (!socket) continue
          // Cada socket à parte: uma mensagem barrada não pode deixar o resto da sala sem estado.
          try {
            if (notification.type === 'RoomChanged') await sendRoom(app, socket)
            else await sendGame(app, socket, notification.from)
          } catch (error) {
            log.error({ err: error, roomCode: notification.roomCode }, 'mensagem barrada')
          }
        }
      })
    },

    snapshot(socket) {
      enqueue(socket.data.session.roomCode, (app) => sendGame(app, socket))
    },
  }
}
