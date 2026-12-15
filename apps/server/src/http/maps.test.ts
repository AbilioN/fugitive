import { ErrorResponseSchema, MapListResponseSchema } from '@foragido/contracts'
import { describe, expect, it } from 'vitest'
import { buildApp } from '../app'
import { FIXTURE_MAPS_DIR } from '../testing/fixtures'

const app = buildApp({ mapsDir: FIXTURE_MAPS_DIR })

describe('GET /maps', () => {
  it('lista as cidades jogáveis', async () => {
    const response = await app.inject({ method: 'GET', url: '/maps' })

    expect(response.statusCode).toBe(200)
    expect(MapListResponseSchema.parse(response.json())).toEqual([
      { id: 'tiny-city', name: 'Tiny City', stations: 24, rounds: 24, recommendedDetectives: null },
    ])
  })
})

describe('GET /maps/:id', () => {
  it('entrega o map.json da cidade, para o cliente desenhar o tabuleiro', async () => {
    const response = await app.inject({ method: 'GET', url: '/maps/tiny-city' })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toMatchObject({ id: 'tiny-city', name: 'Tiny City' })
    expect(response.json<{ stations: unknown[] }>().stations).toHaveLength(24)
  })

  it('cidade que não existe é 404', async () => {
    const response = await app.inject({ method: 'GET', url: '/maps/atlantida' })

    expect(response.statusCode).toBe(404)
    expect(ErrorResponseSchema.parse(response.json())).toEqual({
      error: { code: 'map-not-found' },
    })
  })

  it('não sai da pasta de mapas', async () => {
    const response = await app.inject({ method: 'GET', url: '/maps/..%2F..%2Fpackage.json' })

    expect(response.statusCode).toBe(404)
  })
})

describe('GET /maps/:id/background', () => {
  it('entrega a imagem de fundo com o tipo certo', async () => {
    const response = await app.inject({ method: 'GET', url: '/maps/tiny-city/background' })

    expect(response.statusCode).toBe(200)
    expect(response.headers['content-type']).toBe('image/svg+xml')
    expect(response.body).toContain('<svg')
  })

  it('cidade que não existe é 404', async () => {
    const response = await app.inject({ method: 'GET', url: '/maps/atlantida/background' })

    expect(response.statusCode).toBe(404)
  })
})
