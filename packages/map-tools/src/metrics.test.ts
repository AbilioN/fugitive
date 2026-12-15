import { describe, expect, it } from 'vitest'
import { mapMetrics } from './metrics'
import { tinyCityFile } from './testing/fixtures'
import { validateMap } from './validate'

describe('Métricas do mapa', () => {
  const metrics = mapMetrics(tinyCityFile())

  it('conta estações, conexões e estações de início', () => {
    expect(metrics.stations).toBe(24)
    expect(metrics.connections).toBe(48)
    expect(metrics.startStations).toBe(18)
  })

  it('conta as conexões de cada transporte da cidade', () => {
    expect(metrics.connectionsByTransport).toEqual({ taxi: 37, bus: 8, metro: 2, ferry: 1 })
  })

  it('mostra a distribuição de graus, contando vizinhos distintos', () => {
    expect(metrics.degree).toEqual({
      min: 1,
      max: 6,
      average: 3.67,
      histogram: { 1: 1, 2: 2, 3: 5, 4: 13, 5: 2, 6: 1 },
    })
  })

  it('mede a fração das estações atendidas pelo metrô', () => {
    expect(metrics.metroCoverage).toBe(0.125)
  })

  it('o relatório de validação traz as métricas quando o arquivo passa no esquema', () => {
    expect(validateMap(tinyCityFile()).metrics).toEqual(metrics)
    expect(validateMap({}).metrics).toBeUndefined()
  })

  it('mostra as rodadas da cidade: as das regras base ou as das regras próprias', () => {
    const rules = { maxRounds: 20, revealRounds: [3, 8, 13, 18, 20] }

    expect(metrics.rounds).toBe(24)
    expect(mapMetrics({ ...tinyCityFile(), rules }).rounds).toBe(20)
  })
})
