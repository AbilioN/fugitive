import type { CityGraph } from '@foragido/domain'
import { tinyCity } from '@foragido/domain/testing'
import { createApplication, type Application, type Dependencies } from '../application'
import type { Session } from '../ports'
import {
  fixedClock,
  inMemoryGames,
  inMemoryRooms,
  inMemorySessions,
  recordingPublisher,
  sequentialIds,
  staticMaps,
} from './fakes'
import { scriptedRandom } from './random'

/** A aplicação montada com fakes, e os fakes para inspecionar nos testes. */
export function anApplication(
  graphs: Readonly<Record<string, CityGraph>> = {},
  overrides: Partial<Dependencies> = {},
) {
  const deps = {
    rooms: inMemoryRooms(),
    games: inMemoryGames(),
    sessions: inMemorySessions(),
    maps: staticMaps({ 'tiny-city': tinyCity(), ...graphs }),
    clock: fixedClock(1_000),
    random: scriptedRandom(),
    ids: sequentialIds(),
    publisher: recordingPublisher(),
  }
  const app: Application = createApplication({ ...deps, ...overrides })
  return { app, ...deps }
}

export type TestApplication = ReturnType<typeof anApplication>

export function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(`Esperava sucesso: ${JSON.stringify(result.error)}`)
  return result.value
}

export const sessionOf = ({ roomCode, playerId }: Session): Session => ({ roomCode, playerId })
