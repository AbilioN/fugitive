import {
  createRoom,
  err,
  generateRoomCode,
  joinRoom,
  ok,
  type Result,
  type RoomSettings,
} from '@foragido/domain'
import type { AppError } from '../errors'
import type { Session } from '../ports'
import { loadRoom, requireMap, type Context } from './context'

/** Quantas vezes tentar um código de sala livre antes de desistir (32⁶ códigos possíveis). */
const CODE_ATTEMPTS = 20

/** A sessão de quem acabou de criar a sala ou entrar nela. O token só vai para esse jogador. */
export interface Joined extends Session {
  readonly token: string
}

export interface CreateRoomInput {
  readonly nickname: string
  readonly settings: RoomSettings
}

export interface JoinRoomInput {
  readonly roomCode: string
  readonly nickname: string
}

export function roomUseCases(ctx: Context) {
  async function openSession(roomCode: string, playerId: string): Promise<Joined> {
    const token = ctx.ids.token()
    await ctx.sessions.save(token, { roomCode, playerId })
    return { roomCode, playerId, token }
  }

  return {
    /** Cria a sala com o anfitrião. Ela nasce ociosa: ninguém conectou pelo tempo real ainda. */
    async createRoom({ nickname, settings }: CreateRoomInput): Promise<Result<Joined, AppError>> {
      for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt++) {
        const code = generateRoomCode(ctx.random)
        // A checagem de código livre fica dentro da trava, para duas criações não pegarem o mesmo.
        const created = await ctx.lock.run(code, async () => {
          if (await ctx.rooms.get(code)) return undefined
          const hostId = ctx.ids.id()
          const room = createRoom({ code, host: { id: hostId, nickname }, settings })
          if (!room.ok) return room
          const map = await requireMap(ctx, settings.mapId)
          if (!map.ok) return map
          await ctx.rooms.save({ room: room.value, idleSince: ctx.clock.now() })
          return ok(await openSession(code, hostId))
        })
        if (created) return created
      }
      throw new Error(`Nenhum código de sala livre em ${String(CODE_ATTEMPTS)} tentativas.`)
    },

    async joinRoom({ roomCode, nickname }: JoinRoomInput): Promise<Result<Joined, AppError>> {
      return ctx.lock.run(roomCode, async () => {
        const record = await loadRoom(ctx, roomCode)
        if (!record.ok) return record
        const playerId = ctx.ids.id()
        const room = joinRoom(record.value.room, { id: playerId, nickname })
        if (!room.ok) return room
        await ctx.rooms.save({ ...record.value, room: room.value })
        ctx.publisher.publish({ type: 'RoomChanged', roomCode })
        return ok(await openSession(roomCode, playerId))
      })
    },

    async authenticate(token: string): Promise<Result<Session, AppError>> {
      const session = await ctx.sessions.find(token)
      return session ? ok(session) : err({ type: 'InvalidSession' })
    },
  }
}
