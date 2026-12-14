import { botCommand } from '@foragido/bots'
import {
  botControlling,
  controls,
  drawStartStations,
  err,
  finishRoom,
  gameDecider,
  initialState,
  ok,
  replay,
  roomRules,
  startRoom,
  type Actor,
  type Assignment,
  type DoubleMoveFugitive,
  type GameEvent,
  type MoveDetective,
  type MoveFugitive,
  type Result,
  type Room,
  type StartGame,
  type StationId,
} from '@foragido/domain'
import type { AppError } from '../errors'
import type { RoomRecord, Session } from '../ports'
import {
  projectEvents,
  projectGame,
  type DetectiveEvent,
  type DetectiveView,
  type FugitiveView,
} from '../projections/game-view'
import { loadRoom, type Context } from './context'

/** Os lances que um jogador pode pedir. O `StartGame` é do anfitrião, via `startGame`. */
export type PlayerCommand = MoveFugitive | DoubleMoveFugitive | MoveDetective

/** O estado da partida para um jogador: a visão do papel e os eventos desde `from`. */
export type GameUpdate =
  | {
      readonly version: number
      readonly view: FugitiveView
      readonly events: readonly GameEvent[]
    }
  | {
      readonly version: number
      readonly view: DetectiveView
      readonly events: readonly DetectiveEvent[]
    }

export function gameUseCases(ctx: Context) {
  /**
   * Grava os eventos novos sobre a versão lida, salva a sala se ela mudou (início ou fim da
   * partida) e avisa os jogadores.
   */
  async function commit(
    roomCode: string,
    record: RoomRecord,
    room: Room,
    gameId: string,
    version: number,
    events: readonly GameEvent[],
  ): Promise<Result<undefined, AppError>> {
    const appended = await ctx.games.append(gameId, version, events)
    if (!appended.ok) return appended
    const ended = events.some((event) => event.type === 'GameEnded')
    const next = ended ? finishRoom(room) : room
    if (next !== record.room) {
      await ctx.rooms.save({ ...record, room: next })
      ctx.publisher.publish({ type: 'RoomChanged', roomCode })
    }
    ctx.publisher.publish({ type: 'GameChanged', roomCode, from: version })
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
        return commit(session.roomCode, record.value, room, gameId, 0, decision.value)
      })
    },

    /** Um lance de uma peça que o jogador controla. O domínio decide a vez e a legalidade. */
    play(session: Session, command: PlayerCommand): Promise<Result<undefined, AppError>> {
      return ctx.lock.run(session.roomCode, async () => {
        const record = await loadRoom(ctx, session.roomCode)
        if (!record.ok) return record
        const { room } = record.value
        if (room.gameId === null) return err({ type: 'NoGame' })
        const actor: Actor =
          command.type === 'MoveDetective'
            ? { role: 'detective', id: command.detectiveId }
            : { role: 'fugitive' }
        if (!controls(room, session.playerId, actor)) return err({ type: 'NotYourPiece' })
        const graph = await ctx.maps.graph(room.settings.mapId)
        if (!graph) return err({ type: 'MapNotFound' })

        const events = await ctx.games.load(room.gameId)
        const decision = gameDecider(graph).decide(replay(events), command)
        if (!decision.ok) return decision
        return commit(
          session.roomCode,
          record.value,
          room,
          room.gameId,
          events.length,
          decision.value,
        )
      })
    },

    /**
     * Se a vez é de uma peça de bot, joga um lance dela (ADR-0008) e devolve `true`. O bot
     * detetive só recebe o que os detetives sabem. Quem chama repete enquanto houver lance de
     * bot: um por chamada, para as pessoas acompanharem.
     */
    playBots(roomCode: string): Promise<Result<boolean, AppError>> {
      return ctx.lock.run(roomCode, async () => {
        const record = await loadRoom(ctx, roomCode)
        if (!record.ok) return record
        const { room } = record.value
        if (room.status !== 'playing' || room.gameId === null) return ok(false)
        const graph = await ctx.maps.graph(room.settings.mapId)
        if (!graph) return err({ type: 'MapNotFound' })

        const events = await ctx.games.load(room.gameId)
        const state = replay(events)
        if (state.status !== 'in-progress') return ok(false)
        const piece =
          state.turn.actor === 'detectives' ? state.detectives[state.turn.index] : undefined
        const actor: Actor = piece ? { role: 'detective', id: piece.id } : { role: 'fugitive' }
        const difficulty = botControlling(room, actor)
        if (difficulty === null) return ok(false)

        const command = botCommand(graph, state, events, difficulty, ctx.random)
        const decision = gameDecider(graph).decide(state, command)
        if (!decision.ok) return decision
        const committed = await commit(
          roomCode,
          record.value,
          room,
          room.gameId,
          events.length,
          decision.value,
        )
        return committed.ok ? ok(true) : committed
      })
    },

    /**
     * A visão da partida que cabe ao jogador. Com `from`, inclui os eventos novos desde essa
     * versão, projetados pelo papel; sem `from` (conexão ou reconexão), só a visão.
     */
    async gameUpdate(session: Session, from?: number): Promise<Result<GameUpdate, AppError>> {
      const record = await loadRoom(ctx, session.roomCode)
      if (!record.ok) return record
      const { room } = record.value
      if (room.gameId === null || room.assignment === null) return err({ type: 'NoGame' })
      const events = await ctx.games.load(room.gameId)
      const graph = await ctx.maps.graph(room.settings.mapId)
      if (!graph) return err({ type: 'MapNotFound' })
      const view = projectGame({
        gameId: room.gameId,
        events,
        assignment: room.assignment,
        playerId: session.playerId,
        graph,
        deduction: room.settings.deduction,
      })
      const recent = from === undefined ? [] : events.slice(from)
      return ok(
        view.role === 'fugitive'
          ? { version: events.length, view, events: projectEvents(recent, 'fugitive') }
          : { version: events.length, view, events: projectEvents(recent, 'detective') },
      )
    },
  }
}
