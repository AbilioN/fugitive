import {
  addBot as addBotToRoom,
  chooseRole,
  createRoom,
  err,
  generateRoomCode,
  joinRoom,
  ok,
  removeBot as removeBotFromRoom,
  setConnected,
  updateSettings,
  type BotDifficulty,
  type PlayerRole,
  type Result,
  type Room,
  type RoomError,
  type RoomSettings,
} from '@foragido/domain'
import type { AppError } from '../errors'
import type { RoomRecord, Session } from '../ports'
import { projectRoom, type RoomView } from '../projections/room-view'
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

export interface AddBotInput {
  readonly role: PlayerRole
  readonly difficulty: BotDifficulty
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

  /** Carrega a sala, aplica a mudança, salva e avisa os jogadores. Tudo dentro da trava da sala. */
  function changeRoom(
    roomCode: string,
    change: (record: RoomRecord) => Result<RoomRecord, AppError>,
  ): Promise<Result<undefined, AppError>> {
    return ctx.lock.run(roomCode, async () => {
      const record = await loadRoom(ctx, roomCode)
      if (!record.ok) return record
      const next = change(record.value)
      if (!next.ok) return next
      await ctx.rooms.save(next.value)
      ctx.publisher.publish({ type: 'RoomChanged', roomCode })
      return ok(undefined)
    })
  }

  /** Uma mudança de lobby: só a sala muda, o estado de ociosidade fica como está. */
  const lobbyChange =
    (change: (room: Room) => Result<Room, RoomError>) =>
    (record: RoomRecord): Result<RoomRecord, AppError> => {
      const next = change(record.room)
      return next.ok ? ok({ ...record, room: next.value }) : next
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
          await ctx.rooms.save({
            room: room.value,
            idleSince: ctx.clock.now(),
            turnStartedAt: null,
          })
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

    /** O jogador abriu uma conexão de tempo real: está presente, e a sala não está ociosa. */
    connect({ roomCode, playerId }: Session): Promise<Result<undefined, AppError>> {
      return changeRoom(roomCode, (record) => {
        const next = setConnected(record.room, playerId, true)
        return next.ok ? ok({ ...record, room: next.value, idleSince: null }) : next
      })
    },

    /** A última conexão do jogador caiu. Sem ninguém conectado, a sala fica ociosa. */
    disconnect({ roomCode, playerId }: Session): Promise<Result<undefined, AppError>> {
      return changeRoom(roomCode, (record) => {
        const next = setConnected(record.room, playerId, false)
        if (!next.ok) return next
        const anyone = next.value.players.some((player) => player.connected)
        return ok({
          ...record,
          room: next.value,
          idleSince: anyone ? record.idleSince : ctx.clock.now(),
        })
      })
    },

    chooseRole(
      { roomCode, playerId }: Session,
      role: PlayerRole | null,
    ): Promise<Result<undefined, AppError>> {
      return changeRoom(
        roomCode,
        lobbyChange((room) => chooseRole(room, playerId, role)),
      )
    },

    /** O anfitrião põe um bot do servidor na sala. Bots não têm sessão nem conexão. */
    addBot(
      { roomCode, playerId }: Session,
      { role, difficulty }: AddBotInput,
    ): Promise<Result<undefined, AppError>> {
      return changeRoom(
        roomCode,
        lobbyChange((room) => addBotToRoom(room, playerId, { id: ctx.ids.id(), role, difficulty })),
      )
    },

    removeBot(
      { roomCode, playerId }: Session,
      botId: string,
    ): Promise<Result<undefined, AppError>> {
      return changeRoom(
        roomCode,
        lobbyChange((room) => removeBotFromRoom(room, playerId, botId)),
      )
    },

    async updateSettings(
      { roomCode, playerId }: Session,
      settings: RoomSettings,
    ): Promise<Result<undefined, AppError>> {
      const map = await requireMap(ctx, settings.mapId)
      if (!map.ok) return map
      return changeRoom(
        roomCode,
        lobbyChange((room) => updateSettings(room, playerId, settings)),
      )
    },

    async roomView({ roomCode }: Session): Promise<Result<RoomView, AppError>> {
      const record = await loadRoom(ctx, roomCode)
      return record.ok ? ok(projectRoom(record.value.room)) : record
    },

    async authenticate(token: string): Promise<Result<Session, AppError>> {
      const session = await ctx.sessions.find(token)
      return session ? ok(session) : err({ type: 'InvalidSession' })
    },
  }
}
