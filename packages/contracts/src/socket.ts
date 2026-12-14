import { z } from 'zod'
import {
  BotDifficultySchema,
  ErrorPayloadSchema,
  PlayerRoleSchema,
  RoomSettingsSchema,
  StationIdSchema,
  TicketTypeSchema,
} from './common'
import type { GameState, RoomViewDto } from './views'

// Protocolo de tempo real sobre Socket.IO (ADR-0005). Cada pedido do cliente leva um payload
// validado com Zod e recebe um ack; o servidor envia o estado da sala e o da partida, já
// projetado para o papel de cada jogador.

/** `io(url, { auth: { token } })`: o token da sessão, recebido ao criar a sala ou entrar nela. */
export const HandshakeAuthSchema = z.strictObject({ token: z.string().min(1) })

export const CLIENT_EVENTS = {
  chooseRole: 'room:choose-role',
  updateSettings: 'room:update-settings',
  addBot: 'room:add-bot',
  removeBot: 'room:remove-bot',
  start: 'room:start',
  move: 'game:move',
} as const

export const SERVER_EVENTS = {
  room: 'room:state',
  game: 'game:state',
} as const

export const ChooseRolePayloadSchema = z.strictObject({ role: PlayerRoleSchema.nullable() })

export const UpdateSettingsPayloadSchema = RoomSettingsSchema

/** Só o anfitrião, no lobby: um bot do servidor entra com papel e dificuldade. */
export const AddBotPayloadSchema = z.strictObject({
  role: PlayerRoleSchema,
  difficulty: BotDifficultySchema,
})

export const RemoveBotPayloadSchema = z.strictObject({ playerId: z.string().min(1) })

export const StartPayloadSchema = z.strictObject({})

const MoveSchema = z.strictObject({ to: StationIdSchema, ticket: TicketTypeSchema })

/** Os lances de jogada do domínio: `MoveFugitive`, `DoubleMoveFugitive` e `MoveDetective`. */
export const MovePayloadSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('MoveFugitive'), move: MoveSchema }),
  z.strictObject({ type: z.literal('DoubleMoveFugitive'), first: MoveSchema, second: MoveSchema }),
  z.strictObject({ type: z.literal('MoveDetective'), detectiveId: z.string(), move: MoveSchema }),
])

export const AckSchema = z.discriminatedUnion('ok', [
  z.strictObject({ ok: z.literal(true) }),
  z.strictObject({ ok: z.literal(false), error: ErrorPayloadSchema }),
])

export type HandshakeAuth = z.infer<typeof HandshakeAuthSchema>
export type ChooseRolePayload = z.infer<typeof ChooseRolePayloadSchema>
export type UpdateSettingsPayload = z.infer<typeof UpdateSettingsPayloadSchema>
export type AddBotPayload = z.infer<typeof AddBotPayloadSchema>
export type RemoveBotPayload = z.infer<typeof RemoveBotPayloadSchema>
export type StartPayload = z.infer<typeof StartPayloadSchema>
export type MovePayload = z.infer<typeof MovePayloadSchema>
export type Ack = z.infer<typeof AckSchema>

type Request<Payload> = (payload: Payload, ack: (response: Ack) => void) => void

/** Eventos do cliente para o servidor (genérico do Socket.IO). */
export interface ClientToServerEvents {
  'room:choose-role': Request<ChooseRolePayload>
  'room:update-settings': Request<UpdateSettingsPayload>
  'room:add-bot': Request<AddBotPayload>
  'room:remove-bot': Request<RemoveBotPayload>
  'room:start': Request<StartPayload>
  'game:move': Request<MovePayload>
}

/** Eventos do servidor para o cliente (genérico do Socket.IO). */
export interface ServerToClientEvents {
  'room:state': (room: RoomViewDto) => void
  'game:state': (state: GameState) => void
}
