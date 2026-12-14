import type { GameError, NotEnoughStartStationsError, RoomError } from '@foragido/domain'
import type { ConcurrencyConflict } from './ports'

/** Erros esperados dos casos de uso: sempre em `Result`, nunca lançados. */
export type AppError =
  | { readonly type: 'RoomNotFound' }
  | { readonly type: 'InvalidSession' }
  | { readonly type: 'MapNotFound' }
  /** O jogador tentou mover uma peça que não controla. */
  | { readonly type: 'NotYourPiece' }
  /** A sala ainda não tem partida. */
  | { readonly type: 'NoGame' }
  | ConcurrencyConflict
  | NotEnoughStartStationsError
  | RoomError
  | GameError
