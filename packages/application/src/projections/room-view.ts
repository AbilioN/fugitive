import type { Assignment, Room, RoomPlayer, RoomSettings, RoomStatus } from '@foragido/domain'

/** O que todos os jogadores da sala veem dela. Os papéis são públicos; a partida tem visão própria. */
export interface RoomView {
  readonly code: string
  readonly hostId: string
  readonly settings: RoomSettings
  readonly players: readonly RoomPlayer[]
  readonly status: RoomStatus
  readonly assignment: Assignment | null
}

export function projectRoom(room: Room): RoomView {
  return {
    code: room.code,
    hostId: room.hostId,
    settings: room.settings,
    players: room.players,
    status: room.status,
    assignment: room.assignment,
  }
}
