import {
  AckSchema,
  DetectiveGameStateSchema,
  FugitiveGameStateSchema,
  RoomViewSchema,
  type ClientToServerEvents,
  type GameState,
  type RoomViewDto,
} from '@foragido/contracts'
import { err, ok, type Result } from '@foragido/domain'
import { io, type Socket } from 'socket.io-client'
import type { ClientError } from './http'

/** Situação da conexão de tempo real, para a interface avisar o jogador. */
export type ConnectionStatus = 'connecting' | 'online' | 'reconnecting' | 'unauthorized' | 'closed'

export interface ConnectionHandlers {
  room(room: RoomViewDto): void
  game(state: GameState): void
  status(status: ConnectionStatus): void
}

export type RequestEvent = keyof ClientToServerEvents
export type RequestPayload<E extends RequestEvent> = Parameters<ClientToServerEvents[E]>[0]

/** Uma conexão aberta com a sala. */
export interface GameConnection {
  request<E extends RequestEvent>(
    event: E,
    payload: RequestPayload<E>,
  ): Promise<Result<undefined, ClientError>>
  close(): void
}

/** Abre a conexão de uma vaga. É o port que a store usa; os testes trocam por um fake. */
export type Connect = (token: string, handlers: ConnectionHandlers) => GameConnection

export const REQUEST_TIMEOUT_MS = 10_000

// Tudo que chega do servidor é tratado como desconhecido até passar pelo contrato.
interface UntrustedServerEvents {
  'room:state': (payload: unknown) => void
  'game:state': (payload: unknown) => void
}

// O payload já foi tipado em `request`; aqui todo pedido tem a mesma forma, e o ack é desconhecido.
type UntrustedRequest = (payload: unknown, ack: (response: unknown) => void) => void

type ClientEvents = Record<RequestEvent, UntrustedRequest>

function parseGameState(payload: unknown): GameState | null {
  const fugitive = FugitiveGameStateSchema.safeParse(payload)
  if (fugitive.success) return fugitive.data
  const detective = DetectiveGameStateSchema.safeParse(payload)
  return detective.success ? detective.data : null
}

/** A conexão real, por Socket.IO na mesma origem da página (ADR-0005). */
export function connectSocket(): Connect {
  return (token, handlers) => {
    const socket: Socket<UntrustedServerEvents, ClientEvents> = io({ auth: { token } })
    handlers.status('connecting')

    socket.on('connect', () => {
      handlers.status('online')
    })
    socket.on('disconnect', (reason) => {
      if (reason === 'io client disconnect') {
        handlers.status('closed')
        return
      }
      // Derrubada pelo servidor (ex.: reinício): o Socket.IO não tenta sozinho nesse caso.
      if (reason === 'io server disconnect') socket.connect()
      handlers.status('reconnecting')
    })
    socket.on('connect_error', (error) => {
      if (error.message === 'unauthorized') {
        socket.disconnect()
        handlers.status('unauthorized')
        return
      }
      handlers.status('reconnecting')
    })

    socket.on('room:state', (payload) => {
      const room = RoomViewSchema.safeParse(payload)
      if (room.success) handlers.room(room.data)
      else console.error('room:state fora do contrato', room.error)
    })
    socket.on('game:state', (payload) => {
      const state = parseGameState(payload)
      if (state) handlers.game(state)
      else console.error('game:state fora do contrato', payload)
    })

    return {
      request: (event, payload) =>
        new Promise((resolve) => {
          const name: RequestEvent = event
          const ack = (error: Error | null, response?: unknown) => {
            if (error) {
              resolve(err({ code: 'network' }))
              return
            }
            const parsed = AckSchema.safeParse(response)
            if (!parsed.success) resolve(err({ code: 'bad-response' }))
            else if (parsed.data.ok) resolve(ok(undefined))
            else resolve(err(parsed.data.error))
          }
          socket.timeout(REQUEST_TIMEOUT_MS).emit(name, payload, ack)
        }),
      close: () => {
        socket.disconnect()
      },
    }
  }
}
