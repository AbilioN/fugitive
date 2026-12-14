import type { AppError, Application } from '@foragido/application'
import {
  AddBotPayloadSchema,
  ChooseRolePayloadSchema,
  CLIENT_EVENTS,
  HandshakeAuthSchema,
  MovePayloadSchema,
  RemoveBotPayloadSchema,
  StartPayloadSchema,
  UpdateSettingsPayloadSchema,
  type Ack,
  type ClientToServerEvents,
} from '@foragido/contracts'
import { stationId, type Result } from '@foragido/domain'
import type { FastifyInstance } from 'fastify'
import { Server } from 'socket.io'
import type { z } from 'zod'
import { toErrorPayload } from '../errors'
import {
  playerChannel,
  roomChannel,
  type ForagidoServer,
  type ForagidoSocket,
  type RealtimeHub,
} from './hub'

/** Tamanho máximo de uma mensagem do cliente: os pedidos do jogo são pequenos. */
const MAX_MESSAGE_BYTES = 16 * 1024

/**
 * O endpoint Socket.IO (ADR-0005), no mesmo servidor HTTP do Fastify. O handshake leva o token
 * da sessão; cada pedido é validado com Zod e respondido por ack.
 */
export function attachRealtime(
  app: FastifyInstance,
  application: Application,
  hub: RealtimeHub,
): ForagidoServer {
  const io: ForagidoServer = new Server(app.server, {
    serveClient: false,
    maxHttpBufferSize: MAX_MESSAGE_BYTES,
  })
  hub.attach(io, application)

  io.use((socket, next) => {
    const auth = HandshakeAuthSchema.safeParse(socket.handshake.auth)
    if (!auth.success) {
      next(new Error('unauthorized'))
      return
    }
    void application.authenticate(auth.data.token).then((session) => {
      if (!session.ok) {
        next(new Error('unauthorized'))
        return
      }
      socket.data.session = session.value
      next()
    }, next)
  })

  io.on('connection', (socket) => {
    const { session } = socket.data
    registerRequests(socket, application, app)
    socket.on('disconnect', () => {
      void io
        .in(playerChannel(session))
        .fetchSockets()
        .then(async (tabs) => {
          if (tabs.length === 0) await application.disconnect(session)
        })
    })
    void (async () => {
      await socket.join([roomChannel(session.roomCode), playerChannel(session)])
      const connected = await application.connect(session)
      if (!connected.ok) {
        socket.disconnect(true)
        return
      }
      hub.snapshot(socket)
    })()
  })

  // Fecha as conexões de tempo real antes do Fastify fechar o servidor HTTP.
  app.addHook('preClose', (done) => {
    io.local.disconnectSockets(true)
    io.engine.close()
    done()
  })

  return io
}

function registerRequests(
  socket: ForagidoSocket,
  application: Application,
  app: FastifyInstance,
): void {
  const { session } = socket.data

  function onRequest<S extends z.ZodType>(
    event: keyof ClientToServerEvents,
    schema: S,
    run: (payload: z.infer<S>) => Promise<Result<undefined, AppError>>,
  ): void {
    socket.on(event, (...args: unknown[]) => {
      const last = args.at(-1)
      const ack = typeof last === 'function' ? (last as (response: Ack) => void) : undefined
      const payload = schema.safeParse(args[0])
      if (!payload.success) {
        ack?.({ ok: false, error: { code: 'bad-request' } })
        return
      }
      run(payload.data).then(
        (result) => {
          ack?.(result.ok ? { ok: true } : { ok: false, error: toErrorPayload(result.error) })
        },
        (error: unknown) => {
          app.log.error({ err: error, event }, 'falha ao atender um pedido de tempo real')
          ack?.({ ok: false, error: { code: 'internal' } })
        },
      )
    })
  }

  onRequest(CLIENT_EVENTS.chooseRole, ChooseRolePayloadSchema, ({ role }) =>
    application.chooseRole(session, role),
  )
  onRequest(CLIENT_EVENTS.updateSettings, UpdateSettingsPayloadSchema, (settings) =>
    application.updateSettings(session, settings),
  )
  onRequest(CLIENT_EVENTS.addBot, AddBotPayloadSchema, (bot) => application.addBot(session, bot))
  onRequest(CLIENT_EVENTS.removeBot, RemoveBotPayloadSchema, ({ playerId }) =>
    application.removeBot(session, playerId),
  )
  onRequest(CLIENT_EVENTS.start, StartPayloadSchema, () => application.startGame(session))
  onRequest(CLIENT_EVENTS.move, MovePayloadSchema, (command) =>
    application.play(session, toDomainCommand(command)),
  )
}

type MovePayload = z.infer<typeof MovePayloadSchema>
type Move = Extract<MovePayload, { type: 'MoveFugitive' }>['move']

const toMove = ({ to, ticket }: Move) => ({ to: stationId(to), ticket })

/** O lance do contrato como comando do domínio (as estações ganham o tipo `StationId`). */
function toDomainCommand(command: MovePayload) {
  switch (command.type) {
    case 'MoveFugitive':
      return { type: command.type, move: toMove(command.move) }
    case 'DoubleMoveFugitive':
      return { type: command.type, first: toMove(command.first), second: toMove(command.second) }
    case 'MoveDetective':
      return { type: command.type, detectiveId: command.detectiveId, move: toMove(command.move) }
  }
}
