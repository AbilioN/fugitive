import type { CityGraph, GameEvent } from '@foragido/domain'
import { err, ok } from '@foragido/domain'
import type {
  Clock,
  EventPublisher,
  GameRepository,
  IdGenerator,
  MapCatalog,
  Notification,
  RoomRecord,
  RoomRepository,
  Session,
  SessionStore,
} from '../ports'

/** Fakes em memória dos ports, para os testes da aplicação. */

export function inMemoryRooms(): RoomRepository {
  const records = new Map<string, RoomRecord>()
  return {
    get: (code) => Promise.resolve(records.get(code)),
    save: (record) => {
      records.set(record.room.code, record)
      return Promise.resolve()
    },
    delete: (code) => {
      records.delete(code)
      return Promise.resolve()
    },
    listIdle: (cutoff) =>
      Promise.resolve(
        [...records.values()]
          .filter(({ idleSince }) => idleSince !== null && idleSince <= cutoff)
          .map(({ room }) => room.code),
      ),
  }
}

export function inMemoryGames(): GameRepository {
  const streams = new Map<string, readonly GameEvent[]>()
  return {
    load: (gameId) => Promise.resolve(streams.get(gameId) ?? []),
    append: (gameId, expectedVersion, events) => {
      const current = streams.get(gameId) ?? []
      if (current.length !== expectedVersion) {
        return Promise.resolve(err({ type: 'ConcurrencyConflict' as const }))
      }
      const next = [...current, ...events]
      streams.set(gameId, next)
      return Promise.resolve(ok(next.length))
    },
    delete: (gameId) => {
      streams.delete(gameId)
      return Promise.resolve()
    },
  }
}

export function inMemorySessions(): SessionStore {
  const sessions = new Map<string, Session>()
  return {
    save: (token, session) => {
      sessions.set(token, session)
      return Promise.resolve()
    },
    find: (token) => Promise.resolve(sessions.get(token)),
    deleteRoom: (roomCode) => {
      for (const [token, session] of sessions) {
        if (session.roomCode === roomCode) sessions.delete(token)
      }
      return Promise.resolve()
    },
  }
}

export function staticMaps(graphs: Readonly<Record<string, CityGraph>>): MapCatalog {
  return { graph: (mapId) => Promise.resolve(graphs[mapId]) }
}

export interface FixedClock extends Clock {
  advance(ms: number): void
}

export function fixedClock(start = 0): FixedClock {
  let now = start
  return {
    now: () => now,
    advance: (ms) => {
      now += ms
    },
  }
}

export function sequentialIds(): IdGenerator {
  let ids = 0
  let tokens = 0
  return {
    id: () => `id-${String(++ids)}`,
    token: () => `token-${String(++tokens)}`,
  }
}

export interface RecordingPublisher extends EventPublisher {
  readonly notifications: Notification[]
}

export function recordingPublisher(): RecordingPublisher {
  const notifications: Notification[] = []
  return { notifications, publish: (notification) => notifications.push(notification) }
}
