import { ROOM_IDLE_TIMEOUT_MS } from '@foragido/application'
import { fixedClock } from '@foragido/application/testing'
import { JoinedResponseSchema } from '@foragido/contracts'
import { afterEach, describe, expect, it } from 'vitest'
import { buildApp } from './app'
import { eventually } from './testing/realtime'
import { FIXTURE_MAPS_DIR } from './testing/fixtures'

const settings = { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 }
const apps: ReturnType<typeof buildApp>[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()))
})

describe('Varredura de salas ociosas', () => {
  it('o servidor remove sozinho as salas sem conexão há 30 minutos', async () => {
    const clock = fixedClock(0)
    const app = buildApp({ mapsDir: FIXTURE_MAPS_DIR, clock, sweepIntervalMs: 5 })
    apps.push(app)
    const created = await app.inject({
      method: 'POST',
      url: '/rooms',
      payload: { nickname: 'Ana', settings },
    })
    const { roomCode } = JoinedResponseSchema.parse(created.json())

    clock.advance(ROOM_IDLE_TIMEOUT_MS)

    const gone = await eventually(async () => {
      const response = await app.inject({
        method: 'POST',
        url: `/rooms/${roomCode}/players`,
        payload: { nickname: 'Bia' },
      })
      return response.statusCode === 404
    })
    expect(gone).toBe(true)
  })
})
