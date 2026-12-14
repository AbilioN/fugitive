import type { AppError } from '@foragido/application'
import type { ErrorCode, ErrorPayload } from '@foragido/contracts'

/** O código do contrato de cada erro da aplicação. O `Record` obriga a mapear todos. */
const CODES: Record<AppError['type'], ErrorCode> = {
  RoomNotFound: 'room-not-found',
  InvalidSession: 'invalid-session',
  MapNotFound: 'map-not-found',
  NotYourPiece: 'not-your-piece',
  NoGame: 'no-game',
  ConcurrencyConflict: 'conflict',
  NotEnoughStartStations: 'not-enough-start-stations',
  InvalidNickname: 'invalid-nickname',
  NicknameTaken: 'nickname-taken',
  RoomFull: 'room-full',
  RoomNotInLobby: 'room-not-in-lobby',
  PlayerNotInRoom: 'player-not-in-room',
  NotHost: 'not-host',
  NotABot: 'not-a-bot',
  NotReady: 'not-ready',
  RoleUnavailable: 'role-unavailable',
  InvalidSettings: 'invalid-settings',
  InvalidRules: 'invalid-rules',
  InvalidSetup: 'invalid-setup',
  IllegalMove: 'illegal-move',
  GameAlreadyStarted: 'game-already-started',
  GameNotStarted: 'game-not-started',
  GameOver: 'game-over',
  NotYourTurn: 'not-your-turn',
  DoubleMoveUnavailable: 'double-move-unavailable',
}

const STATUS: Partial<Record<AppError['type'], number>> = {
  RoomNotFound: 404,
  MapNotFound: 404,
  InvalidSession: 401,
  NotHost: 403,
  NotYourPiece: 403,
  ConcurrencyConflict: 409,
  NicknameTaken: 409,
  RoomFull: 409,
  RoomNotInLobby: 409,
  RoleUnavailable: 409,
}

export function toErrorPayload(error: AppError): ErrorPayload {
  const code = CODES[error.type]
  const detail =
    'problem' in error
      ? error.problem
      : 'reason' in error
        ? error.reason
        : 'role' in error
          ? error.role
          : undefined
  return detail === undefined ? { code } : { code, detail }
}

/** Status HTTP de um erro. O que não é "não encontrado", proibido ou conflito é 422. */
export function httpStatus(error: AppError): number {
  return STATUS[error.type] ?? 422
}
