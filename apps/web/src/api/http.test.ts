import { describe, expect, it, vi } from 'vitest'
import { TINY_CITY_JSON } from '../testing/maps'
import { createHttpApi, type Fetch } from './http'

const settings = { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 }
const joined = { roomCode: 'ABC234', playerId: 'p1', token: 'token-1' }

function respond(status: number, body: unknown) {
  return vi.fn<Fetch>(() => Promise.resolve(Response.json(body, { status })))
}

describe('API HTTP do cliente', () => {
  it('lista os mapas jogáveis', async () => {
    const maps = [
      { id: 'tiny-city', name: 'Tiny City', stations: 24, rounds: 24, recommendedDetectives: null },
    ]
    const fetch = respond(200, maps)

    expect(await createHttpApi(fetch).listMaps()).toEqual({ ok: true, value: maps })
    expect(fetch).toHaveBeenCalledWith('/maps', undefined)
  })

  it('cria a sala e devolve a sessão', async () => {
    const fetch = respond(201, joined)

    const result = await createHttpApi(fetch).createRoom({ nickname: 'Ana', settings })

    expect(result).toEqual({ ok: true, value: joined })
    const [url, init] = fetch.mock.calls[0] ?? []
    expect(url).toBe('/rooms')
    expect(init?.method).toBe('POST')
    expect(new Headers(init?.headers).get('content-type')).toBe('application/json')
    expect(JSON.parse(init?.body as string)).toEqual({ nickname: 'Ana', settings })
  })

  it('entra na sala pelo código, que vai em maiúsculas', async () => {
    const fetch = respond(201, joined)

    const result = await createHttpApi(fetch).joinRoom('abc234', { nickname: 'Bia' })

    expect(result).toEqual({ ok: true, value: joined })
    expect(fetch.mock.calls[0]?.[0]).toBe('/rooms/ABC234/players')
  })

  it('um erro do servidor vira o código do contrato, com o detalhe', async () => {
    const fetch = respond(422, { error: { code: 'invalid-settings', detail: 'police' } })

    expect(await createHttpApi(fetch).createRoom({ nickname: 'Ana', settings })).toEqual({
      ok: false,
      error: { code: 'invalid-settings', detail: 'police' },
    })
  })

  it('sem conexão com o servidor, o erro é "network"', async () => {
    const fetch = vi.fn<Fetch>(() => Promise.reject(new TypeError('Failed to fetch')))

    expect(await createHttpApi(fetch).listMaps()).toEqual({
      ok: false,
      error: { code: 'network' },
    })
  })

  it('uma resposta fora do contrato é "bad-response"', async () => {
    expect(
      await createHttpApi(respond(201, { roomCode: 'x' })).joinRoom('ABC234', { nickname: 'Bia' }),
    ).toEqual({
      ok: false,
      error: { code: 'bad-response' },
    })
    expect(await createHttpApi(respond(500, 'oops')).listMaps()).toEqual({
      ok: false,
      error: { code: 'bad-response' },
    })
  })

  it('carrega a cidade: o mapa validado, o grafo do domínio e o endereço da imagem de fundo', async () => {
    const fetch = respond(200, TINY_CITY_JSON)

    const city = await createHttpApi(fetch).loadCity('tiny-city')

    expect(fetch.mock.calls[0]?.[0]).toBe('/maps/tiny-city')
    if (!city.ok) throw new Error('esperava a cidade')
    expect(city.value.map.id).toBe('tiny-city')
    expect(city.value.graph.stationIds).toHaveLength(24)
    expect(city.value.backgroundUrl).toBe('/maps/tiny-city/background')
  })

  it('um mapa inválido não é carregado', async () => {
    expect(await createHttpApi(respond(200, { id: 'quebrado' })).loadCity('quebrado')).toEqual({
      ok: false,
      error: { code: 'bad-response' },
    })
  })
})
