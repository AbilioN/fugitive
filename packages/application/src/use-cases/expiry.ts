import type { Context } from './context'

/** Quanto tempo uma sala sem nenhuma conexão sobrevive (ADR-0006). */
export const ROOM_IDLE_TIMEOUT_MS = 30 * 60 * 1000

export function expiryUseCases(ctx: Context) {
  return {
    /** Remove as salas ociosas há `ROOM_IDLE_TIMEOUT_MS` ou mais, com sessões e partida. */
    async expireIdleRooms(): Promise<string[]> {
      const cutoff = ctx.clock.now() - ROOM_IDLE_TIMEOUT_MS
      const removed: string[] = []
      for (const code of await ctx.rooms.listIdle(cutoff)) {
        await ctx.lock.run(code, async () => {
          // Alguém pode ter conectado entre a listagem e a trava.
          const record = await ctx.rooms.get(code)
          if (!record) return
          const { room, idleSince } = record
          if (idleSince === null || idleSince > cutoff) return
          await ctx.rooms.delete(code)
          await ctx.sessions.deleteRoom(code)
          if (room.gameId !== null) await ctx.games.delete(room.gameId)
          removed.push(code)
        })
      }
      return removed
    },
  }
}
