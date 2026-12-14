import { ErrorResponseSchema, JoinedResponseSchema } from '@foragido/contracts'
import { describe, expect, it } from 'vitest'
import { buildApp } from '../app'
import { FIXTURE_MAPS_DIR } from '../testing/fixtures'

const settings = { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 }

function post(app: ReturnType<typeof buildApp>, url: string, payload: unknown) {
  return app.inject({ method: 'POST', url, payload: payload as object })
}

describe('POST /rooms', () => {
  it('cria a sala e devolve a sessão do anfitrião', async () => {
    const app = buildApp({ mapsDir: FIXTURE_MAPS_DIR })

    const response = await post(app, '/rooms', { nickname: 'Ana', settings })

    expect(response.statusCode).toBe(201)
    const joined = JoinedResponseSchema.parse(response.json())
    expect(joined.token.length).toBeGreaterThan(20)
  })

  it('um corpo fora do contrato é 400', async () => {
    const app = buildApp({ mapsDir: FIXTURE_MAPS_DIR })

    const response = await post(app, '/rooms', { nickname: 'Ana' })

    expect(response.statusCode).toBe(400)
    expect(ErrorResponseSchema.parse(response.json())).toEqual({ error: { code: 'bad-request' } })
  })

  it('um JSON quebrado também é 400, no formato do contrato', async () => {
    const app = buildApp({ mapsDir: FIXTURE_MAPS_DIR })

    const response = await app.inject({
      method: 'POST',
      url: '/rooms',
      headers: { 'content-type': 'application/json' },
      payload: '{"nickname":',
    })

    expect(response.statusCode).toBe(400)
    expect(response.json()).toEqual({ error: { code: 'bad-request' } })
  })

  it('mapa fora do catálogo é 404', async () => {
    const app = buildApp({ mapsDir: FIXTURE_MAPS_DIR })

    const response = await post(app, '/rooms', {
      nickname: 'Ana',
      settings: { ...settings, mapId: 'atlantida' },
    })

    expect(response.statusCode).toBe(404)
    expect(response.json()).toEqual({ error: { code: 'map-not-found' } })
  })

  it('configuração recusada pelas regras é 422, com o motivo', async () => {
    const app = buildApp({ mapsDir: FIXTURE_MAPS_DIR })

    const response = await post(app, '/rooms', {
      nickname: 'Ana',
      settings: { ...settings, detectives: 9 },
    })

    expect(response.statusCode).toBe(422)
    expect(response.json()).toEqual({
      error: { code: 'invalid-settings', detail: 'detectives' },
    })
  })
})

describe('POST /rooms/:code/players', () => {
  it('entra na sala e devolve a sessão do novo jogador', async () => {
    const app = buildApp({ mapsDir: FIXTURE_MAPS_DIR })
    const host = JoinedResponseSchema.parse(
      (await post(app, '/rooms', { nickname: 'Ana', settings })).json(),
    )

    const response = await post(app, `/rooms/${host.roomCode}/players`, { nickname: 'Bia' })

    expect(response.statusCode).toBe(201)
    const guest = JoinedResponseSchema.parse(response.json())
    expect(guest.roomCode).toBe(host.roomCode)
    expect(guest.playerId).not.toBe(host.playerId)
    expect(guest.token).not.toBe(host.token)
  })

  it('apelido repetido é 409', async () => {
    const app = buildApp({ mapsDir: FIXTURE_MAPS_DIR })
    const host = JoinedResponseSchema.parse(
      (await post(app, '/rooms', { nickname: 'Ana', settings })).json(),
    )

    const response = await post(app, `/rooms/${host.roomCode}/players`, { nickname: 'ana' })

    expect(response.statusCode).toBe(409)
    expect(response.json()).toEqual({ error: { code: 'nickname-taken' } })
  })

  it('sala que não existe, ou código fora do formato, é 404', async () => {
    const app = buildApp({ mapsDir: FIXTURE_MAPS_DIR })

    for (const code of ['ZZZZZZ', 'nada']) {
      const response = await post(app, `/rooms/${code}/players`, { nickname: 'Bia' })
      expect(response.statusCode).toBe(404)
      expect(response.json()).toEqual({ error: { code: 'room-not-found' } })
    }
  })
})
