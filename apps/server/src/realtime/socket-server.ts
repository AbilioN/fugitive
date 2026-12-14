import type { Application } from '@foragido/application'
import { HandshakeAuthSchema } from '@foragido/contracts'
import type { FastifyInstance } from 'fastify'
import { Server } from 'socket.io'
import { playerChannel, roomChannel, type ForagidoServer, type RealtimeHub } from './hub'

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
