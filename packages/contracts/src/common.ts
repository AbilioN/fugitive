import { z } from 'zod'

/** Código de convite: 6 caracteres sem os que se confundem (I, O, 0 e 1). Igual ao domínio. */
export const RoomCodeSchema = z.string().regex(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/)

export const NicknameSchema = z.string().trim().min(1).max(20)

/** O id de um mapa é o nome da pasta da cidade, em kebab-case. */
export const MapIdSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)

export const StationIdSchema = z.int().positive()

/** Contagens pequenas (rodadas, bilhetes, peças). */
export const CountSchema = z.int().nonnegative()

export const TicketTypeSchema = z.enum(['taxi', 'bus', 'metro', 'black'])

export const TicketCountsSchema = z.strictObject({
  taxi: CountSchema,
  bus: CountSchema,
  metro: CountSchema,
  black: CountSchema,
})

export const PlayerRoleSchema = z.enum(['fugitive', 'detective'])

export const PieceKindSchema = z.enum(['detective', 'police'])

/** A dificuldade de um bot do servidor (ADR-0008). Igual ao domínio. */
export const BotDifficultySchema = z.enum(['easy', 'medium', 'hard'])

/** A configuração da sala. O que vier sem os campos da Fase 6 recebe os padrões (ADR-0009). */
export const RoomSettingsSchema = z.strictObject({
  mapId: MapIdSchema,
  detectives: CountSchema.max(10),
  police: CountSchema.max(10),
  deduction: z.boolean().default(true),
  /** Segundos por vez; o domínio aceita 0 (sem limite), 30, 60 ou 120. */
  turnSeconds: CountSchema.max(600).default(60),
})

/** Os códigos de erro que o cliente pode receber. O texto para o jogador fica no cliente (i18n). */
export const ERROR_CODES = [
  // Protocolo
  'bad-request',
  'unauthorized',
  'internal',
  // Aplicação
  'room-not-found',
  'invalid-session',
  'map-not-found',
  'not-your-piece',
  'no-game',
  'conflict',
  'not-enough-start-stations',
  // Sala
  'invalid-nickname',
  'nickname-taken',
  'room-full',
  'room-not-in-lobby',
  'player-not-in-room',
  'not-host',
  'not-ready',
  'role-unavailable',
  'invalid-settings',
  'not-a-bot',
  // Partida
  'invalid-rules',
  'invalid-setup',
  'illegal-move',
  'game-already-started',
  'game-not-started',
  'game-over',
  'not-your-turn',
  'double-move-unavailable',
] as const

export const ErrorCodeSchema = z.enum(ERROR_CODES)

export const ErrorPayloadSchema = z.strictObject({
  code: ErrorCodeSchema,
  /** O motivo, quando o código tem variações (ex.: `illegal-move` → `no-connection`). */
  detail: z.string().optional(),
})

export type RoomSettingsDto = z.infer<typeof RoomSettingsSchema>
export type BotDifficultyDto = z.infer<typeof BotDifficultySchema>
export type ErrorCode = z.infer<typeof ErrorCodeSchema>
export type ErrorPayload = z.infer<typeof ErrorPayloadSchema>
