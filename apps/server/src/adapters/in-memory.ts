import type {
  GameRepository,
  RoomRecord,
  RoomRepository,
  Session,
  SessionStore,
} from '@foragido/application'
import { err, ok, type GameEvent } from '@foragido/domain'

// Persistência em memória (ADR-0001): o estado some quando o servidor reinicia. O PostgreSQL
// entra depois atrás dos mesmos ports. Os valores guardados são imutáveis (domínio), então não
// precisam ser copiados.

const resolved = Promise.resolve()

export function inMemoryRoomRepository(): RoomRepository {
  const records = new Map<string, RoomRecord>()
  return {
    get: (code) => Promise.resolve(records.get(code)),
    save: (record) => {
      records.set(record.room.code, record)
      return resolved
    },
    delete: (code) => {
      records.delete(code)
      return resolved
    },
    listIdle: (cutoff) => {
      const idle: string[] = []
      for (const [code, { idleSince }] of records) {
        if (idleSince !== null && idleSince <= cutoff) idle.push(code)
      }
      return Promise.resolve(idle)
    },
  }
}

export function inMemoryGameRepository(): GameRepository {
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
      return resolved
    },
  }
}

export function inMemorySessionStore(): SessionStore {
  const sessions = new Map<string, Session>()
  return {
    save: (token, session) => {
      sessions.set(token, session)
      return resolved
    },
    find: (token) => Promise.resolve(sessions.get(token)),
    deleteRoom: (roomCode) => {
      for (const [token, session] of sessions) {
        if (session.roomCode === roomCode) sessions.delete(token)
      }
      return resolved
    },
  }
}
