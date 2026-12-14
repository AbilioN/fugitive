import type { Application } from '@foragido/application'
import {
  CreateRoomRequestSchema,
  JoinRoomRequestSchema,
  RoomCodeSchema,
  type ErrorResponse,
  type JoinedResponse,
} from '@foragido/contracts'
import type { FastifyInstance, FastifyReply } from 'fastify'
import { httpStatus, toErrorPayload } from '../errors'

const badRequest: ErrorResponse = { error: { code: 'bad-request' } }
const roomNotFound: ErrorResponse = { error: { code: 'room-not-found' } }

/** Criar e entrar na sala: pedido e resposta, e a resposta leva o token da sessão (ADR-0005). */
export function registerRoomRoutes(app: FastifyInstance, application: Application): void {
  app.post('/rooms', async (request, reply) => {
    const body = CreateRoomRequestSchema.safeParse(request.body)
    if (!body.success) return reply.code(400).send(badRequest)
    return joined(reply, await application.createRoom(body.data))
  })

  app.post<{ Params: { code: string } }>('/rooms/:code/players', async (request, reply) => {
    const code = RoomCodeSchema.safeParse(request.params.code)
    if (!code.success) return reply.code(404).send(roomNotFound)
    const body = JoinRoomRequestSchema.safeParse(request.body)
    if (!body.success) return reply.code(400).send(badRequest)
    return joined(
      reply,
      await application.joinRoom({ roomCode: code.data, nickname: body.data.nickname }),
    )
  })
}

function joined(
  reply: FastifyReply,
  result: Awaited<ReturnType<Application['createRoom']>>,
): FastifyReply {
  if (!result.ok) {
    return reply.code(httpStatus(result.error)).send({ error: toErrorPayload(result.error) })
  }
  const { roomCode, playerId, token } = result.value
  const body: JoinedResponse = { roomCode, playerId, token }
  return reply.code(201).send(body)
}
