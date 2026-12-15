import { stationId as s } from '@foragido/domain'
import { describe, expect, it } from 'vitest'
import { loadMap } from './load-map'
import { tinyCityFile } from './testing/fixtures'

describe('Carregar um mapa para o jogo', () => {
  it('um map.json válido vira o grafo do domínio, com as conexões nas duas direções', () => {
    const loaded = loadMap(tinyCityFile())
    if (!loaded.ok) throw new Error('o tiny-city deveria carregar')
    const { graph, map } = loaded.value

    expect(graph.id).toBe('tiny-city')
    expect(graph.stationIds).toHaveLength(24)
    expect(graph.startStations).toEqual(map.startStations)
    expect(graph.routesFrom(s(20))).toContainEqual({
      to: s(6),
      transport: 'ferry',
      ticket: 'black',
      specialOnly: true,
    })
  })

  it('cada transporte da cidade consome o bilhete do jogo para o qual mapeia (VLT → ônibus)', () => {
    const map = tinyCityFile()
    map.transports.push({
      id: 'vlt',
      label: 'VLT',
      ticket: 'bus',
      color: '#C0392B',
      specialOnly: false,
    })
    map.connections.push({ a: 1, b: 8, transport: 'vlt' })

    const loaded = loadMap(map)

    expect(loaded.ok && loaded.value.graph.routesFrom(s(1))).toContainEqual({
      to: s(8),
      transport: 'vlt',
      ticket: 'bus',
      specialOnly: false,
    })
  })

  it('um mapa com erro não carrega e devolve o relatório da validação', () => {
    const map = tinyCityFile()
    map.startStations = []

    const loaded = loadMap(map)

    expect(loaded.ok).toBe(false)
    expect(!loaded.ok && loaded.error.errors.map((issue) => issue.code)).toEqual([
      'too-few-start-stations',
    ])
  })

  it('os limites da validação podem ser ajustados ao carregar', () => {
    const map = tinyCityFile()
    map.startStations = [1, 3, 5]

    expect(loadMap(map, { minStartStations: 3 }).ok).toBe(true)
  })

  it('o grafo carregado traz as regras da cidade (ADR-0010)', () => {
    const rules = { maxRounds: 20, revealRounds: [3, 8, 13, 18, 20], doubleMoves: 1 }
    const loaded = loadMap({ ...tinyCityFile(), rules })
    if (!loaded.ok) throw new Error('o tiny-city com regras próprias deveria carregar')

    expect(loaded.value.graph.rules).toMatchObject(rules)
  })
})
