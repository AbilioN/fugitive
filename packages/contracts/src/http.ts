import { z } from 'zod'
import {
  ErrorPayloadSchema,
  MapIdSchema,
  NicknameSchema,
  RoomCodeSchema,
  RoomSettingsSchema,
} from './common'

/** `POST /rooms`: cria a sala; quem cria é o anfitrião. */
export const CreateRoomRequestSchema = z.strictObject({
  nickname: NicknameSchema,
  settings: RoomSettingsSchema,
})

/** `POST /rooms/:code/players`: entra numa sala do lobby. */
export const JoinRoomRequestSchema = z.strictObject({
  nickname: NicknameSchema,
})

/** A sessão do jogador. O token vai só para ele e abre a conexão de tempo real. */
export const JoinedResponseSchema = z.strictObject({
  roomCode: RoomCodeSchema,
  playerId: z.string().min(1),
  token: z.string().min(1),
})

export const ErrorResponseSchema = z.strictObject({
  error: ErrorPayloadSchema,
})

export const MapSummarySchema = z.strictObject({
  id: MapIdSchema,
  name: z.string().min(1),
  stations: z.int().nonnegative(),
})

/** `GET /maps`: as cidades jogáveis. */
export const MapListResponseSchema = z.array(MapSummarySchema)

export type CreateRoomRequest = z.infer<typeof CreateRoomRequestSchema>
export type JoinRoomRequest = z.infer<typeof JoinRoomRequestSchema>
export type JoinedResponse = z.infer<typeof JoinedResponseSchema>
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>
export type MapSummary = z.infer<typeof MapSummarySchema>
