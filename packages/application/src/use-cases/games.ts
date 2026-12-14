import {
  drawStartStations,
  err,
  finishRoom,
  gameDecider,
  initialState,
  ok,
  roomRules,
  startRoom,
  type Assignment,
  type GameEvent,
  type Result,
  type Room,
  type StartGame,
  type StationId,
} from '@foragido/domain'
import type { AppError } from '../errors'
import type { Session } from '../ports'
import { loadRoom, type Context } from './context'

export function gameUseCases(ctx: Context) {
  /** Grava os eventos novos, encerra a sala se a partida acabou e avisa os jogadores. */
  async function commit(
    session: Session,
    record: { room: Room; idleSince: number | null },
    gameId: string,
    version: number,
    events: readonly GameEvent[],
  ): Promise<Result<undefined, AppError>> {
    const appended = await ctx.games.append(gameId, version, events)
    if (!appended.ok) return appended
    const ended = events.some((event) => event.type === 'GameEnded')
    const room = ended ? finishRoom(record.room) : record.room
    if (room !== record.room || version === 0) {
      await ctx.rooms.save({ ...record, room })
      ctx.publisher.publish({ type: 'RoomChanged', roomCode: session.roomCode })
    }
    ctx.publisher.publish({ type: 'GameChanged', roomCode: session.roomCode, from: version })
    return ok(undefined)
  }

  return {
    /** O anfitrião inicia: as peças são repartidas, as posições sorteadas e a partida registrada. */
    startGame(session: Session): Promise<Result<undefined, AppError>> {
      return ctx.lock.run(session.roomCode, async () => {
        const record = await loadRoom(ctx, session.roomCode)
        if (!record.ok) return record
        const gameId = ctx.ids.id()
        const started = startRoom(record.value.room, session.playerId, gameId)
        if (!started.ok) return started
        const room = started.value
        const graph = await ctx.maps.graph(room.settings.mapId)
        if (!graph) return err({ type: 'MapNotFound' })

        const { pieces } = room.assignment as Assignment
        const drawn = drawStartStations(graph.startStations, 1 + pieces.length, ctx.random)
        if (!drawn.ok) return drawn
        const [fugitive, ...others] = drawn.value as [StationId, ...StationId[]]
        const command: StartGame = {
          type: 'StartGame',
          rules: roomRules(room.settings),
          fugitive,
          detectives: pieces.map((piece, index) => ({
            id: piece.pieceId,
            kind: piece.kind,
            station: others[index] as StationId,
          })),
        }
        const decision = gameDecider(graph).decide(initialState, command)
        if (!decision.ok) return decision
        return commit(session, { ...record.value, room }, gameId, 0, decision.value)
      })
    },
  }
}
