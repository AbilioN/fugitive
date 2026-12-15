import { describe, expect, it } from 'vitest'
import { stationId as s } from '../shared/station-id'
import { BASE_RULES } from '../rules/game-rules'
import { aGraph, STANDARD_TRANSPORTS } from '../testing/graph-builder'
import { tinyCity, tinyCityDefinition } from '../testing/tiny-city'
import { CityGraph, type CityGraphDefinition } from './city-graph'

const base: CityGraphDefinition = {
  id: 'teste',
  transports: STANDARD_TRANSPORTS,
  stations: [{ id: 1 }, { id: 2 }, { id: 3 }],
  connections: [{ a: 1, b: 2, transport: 'taxi' }],
  startStations: [1, 2],
}

describe('CityGraph', () => {
  it('lista as rotas que partem de uma estação, com o bilhete que cada uma consome', () => {
    const graph = tinyCity()

    expect(graph.routesFrom(s(2))).toEqual(
      expect.arrayContaining([
        { to: 1, transport: 'taxi', ticket: 'taxi', specialOnly: false },
        { to: 3, transport: 'taxi', ticket: 'taxi', specialOnly: false },
        { to: 8, transport: 'taxi', ticket: 'taxi', specialOnly: false },
        { to: 14, transport: 'metro', ticket: 'metro', specialOnly: false },
      ]),
    )
    expect(graph.routesFrom(s(2))).toHaveLength(4)
  })

  it('trata as conexões como não direcionadas', () => {
    expect(tinyCity().routesFrom(s(14))).toContainEqual({
      to: 2,
      transport: 'metro',
      ticket: 'metro',
      specialOnly: false,
    })
  })

  it('permite várias conexões entre as mesmas estações, uma por transporte', () => {
    const graph = aGraph().withTaxi(1, 2).withBus(1, 2).build()

    expect(graph.routesFrom(s(1)).map((route) => route.transport)).toEqual(['taxi', 'bus'])
  })

  it('marca a rota do transporte especial como exclusiva do bilhete preto', () => {
    expect(tinyCity().routesFrom(s(6))).toContainEqual({
      to: 20,
      transport: 'ferry',
      ticket: 'black',
      specialOnly: true,
    })
  })

  it('expõe as estações, as estações de início e o id do mapa', () => {
    const graph = tinyCity()

    expect(graph.id).toBe('tiny-city')
    expect(graph.stationIds).toHaveLength(24)
    expect(graph.hasStation(s(24))).toBe(true)
    expect(graph.hasStation(s(99))).toBe(false)
    expect(graph.startStations).toEqual(tinyCityDefinition.startStations)
    expect(graph.routesFrom(s(99))).toEqual([])
  })

  it('rejeita estação com id repetido', () => {
    const result = CityGraph.create({ ...base, stations: [{ id: 1 }, { id: 1 }, { id: 2 }] })

    expect(result).toEqual({ ok: false, error: { type: 'DuplicateStation', station: 1 } })
  })

  it('rejeita conexão que referencia estação inexistente', () => {
    const result = CityGraph.create({
      ...base,
      connections: [{ a: 1, b: 9, transport: 'taxi' }],
    })

    expect(result).toEqual({
      ok: false,
      error: { type: 'UnknownStation', station: 9, context: 'connection' },
    })
  })

  it('rejeita conexão que parte de estação inexistente', () => {
    const result = CityGraph.create({
      ...base,
      connections: [{ a: 8, b: 1, transport: 'taxi' }],
    })

    expect(result).toEqual({
      ok: false,
      error: { type: 'UnknownStation', station: 8, context: 'connection' },
    })
  })

  it('rejeita estação de início inexistente', () => {
    const result = CityGraph.create({ ...base, startStations: [1, 7] })

    expect(result).toEqual({
      ok: false,
      error: { type: 'UnknownStation', station: 7, context: 'startStations' },
    })
  })

  it('rejeita conexão com transporte que não está no catálogo', () => {
    const result = CityGraph.create({
      ...base,
      connections: [{ a: 1, b: 2, transport: 'teleférico' }],
    })

    expect(result).toEqual({
      ok: false,
      error: { type: 'UnknownTransport', transport: 'teleférico' },
    })
  })

  it('exige que transporte especial use bilhete preto e que só ele use bilhete preto', () => {
    const specialWithoutBlack = CityGraph.create({
      ...base,
      transports: [{ id: 'barca', ticket: 'bus', specialOnly: true }],
    })
    const blackWithoutSpecial = CityGraph.create({
      ...base,
      transports: [{ id: 'taxi', ticket: 'black', specialOnly: false }],
    })

    expect(specialWithoutBlack).toEqual({
      ok: false,
      error: { type: 'InconsistentSpecialTransport', transport: 'barca' },
    })
    expect(blackWithoutSpecial).toEqual({
      ok: false,
      error: { type: 'InconsistentSpecialTransport', transport: 'taxi' },
    })
  })

  it('sem regras próprias, a cidade usa as regras base', () => {
    expect(tinyCity().rules).toEqual(BASE_RULES)
  })

  it('a cidade pode trazer regras próprias, que valem sobre as regras base', () => {
    const result = CityGraph.create({
      ...base,
      rules: {
        maxRounds: 20,
        revealRounds: [3, 8, 13, 18, 20],
        detectiveTickets: { taxi: 9, bus: 6, metro: 3 },
        blackTickets: 2,
        doubleMoves: 1,
      },
    })

    expect(result.ok && result.value.rules).toEqual({
      ...BASE_RULES,
      maxRounds: 20,
      revealRounds: [3, 8, 13, 18, 20],
      detectiveTickets: { taxi: 9, bus: 6, metro: 3 },
      blackTickets: 2,
      doubleMoves: 1,
    })
  })

  it('rejeita regras próprias inválidas, como uma aparição depois da última rodada', () => {
    const result = CityGraph.create({ ...base, rules: { maxRounds: 20 } })

    expect(result).toEqual({
      ok: false,
      error: { type: 'InvalidRules', problem: 'reveal-rounds' },
    })
  })
})
