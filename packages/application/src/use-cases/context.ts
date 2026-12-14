import { err, ok, type Result } from '@foragido/domain'
import type { AppError } from '../errors'
import type {
  Clock,
  EventPublisher,
  GameRepository,
  IdGenerator,
  MapCatalog,
  RandomSource,
  RoomRecord,
  RoomRepository,
  SessionStore,
} from '../ports'
import type { KeyedLock } from '../support/keyed-lock'

/** As implementações dos ports que a aplicação recebe do servidor (ou dos testes). */
export interface Dependencies {
  readonly rooms: RoomRepository
  readonly games: GameRepository
  readonly sessions: SessionStore
  readonly maps: MapCatalog
  readonly clock: Clock
  readonly random: RandomSource
  readonly ids: IdGenerator
  readonly publisher: EventPublisher
}

export interface Context extends Dependencies {
  /** Uma operação por sala de cada vez. */
  readonly lock: KeyedLock
}

export async function loadRoom(ctx: Context, code: string): Promise<Result<RoomRecord, AppError>> {
  const record = await ctx.rooms.get(code)
  return record ? ok(record) : err({ type: 'RoomNotFound' })
}

export async function requireMap(
  ctx: Context,
  mapId: string,
): Promise<Result<undefined, AppError>> {
  return (await ctx.maps.graph(mapId)) ? ok(undefined) : err({ type: 'MapNotFound' })
}
