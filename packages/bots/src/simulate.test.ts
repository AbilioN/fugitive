import { BOT_DIFFICULTIES, CityGraph } from '@foragido/domain'
import { tinyCity, tinyCityDefinition } from '@foragido/domain/testing'
import { createFileMapCatalog } from '@foragido/map-tools/node'
import fc from 'fast-check'
import { beforeAll, describe, expect, it } from 'vitest'
import { seededRandom } from './random'
import { runSimulation, simulateGame, type Scenario } from './simulate'

const tiny = tinyCity()
const hardVsHard: Scenario = { detectives: 3, police: 0, fugitive: 'hard', detectiveBots: 'hard' }

let rio: CityGraph
beforeAll(async () => {
  const loaded = await createFileMapCatalog().load('rio-de-janeiro')
  if (!loaded.ok) throw new Error('o mapa do Rio deveria carregar')
  rio = loaded.value.graph
})

const arbitraryScenario = fc.record({
  detectives: fc.integer({ min: 2, max: 5 }),
  police: fc.integer({ min: 0, max: 2 }),
  fugitive: fc.constantFrom(...BOT_DIFFICULTIES),
  detectiveBots: fc.constantFrom(...BOT_DIFFICULTIES),
})

describe('Simulador: uma partida entre bots', () => {
  it('vai até o fim e tem um vencedor', () => {
    const outcome = simulateGame(tiny, hardVsHard, seededRandom(1))

    expect(outcome.ok).toBe(true)
    if (!outcome.ok) return
    expect(['fugitive', 'detectives']).toContain(outcome.value.winner)
    expect(outcome.value.rounds).toBeGreaterThanOrEqual(1)
    expect(outcome.value.rounds).toBeLessThanOrEqual(24)
  })

  it('segue as regras próprias da cidade, como o número de rodadas (ADR-0010)', () => {
    const short = CityGraph.create({
      ...tinyCityDefinition,
      rules: { maxRounds: 6, revealRounds: [3, 6] },
    })
    if (!short.ok) throw new Error('a variante curta do tiny-city deveria ser válida')
    const easyDetectives: Scenario = { ...hardVsHard, detectives: 2, detectiveBots: 'easy' }
    const rounds = Array.from({ length: 20 }, (_, seed) => {
      const outcome = simulateGame(short.value, easyDetectives, seededRandom(seed))
      return outcome.ok ? outcome.value.rounds : Number.NaN
    })

    expect(Math.max(...rounds)).toBeLessThanOrEqual(6)
  })

  it('a mesma semente dá a mesma partida', () => {
    expect(simulateGame(tiny, hardVsHard, seededRandom(42))).toEqual(
      simulateGame(tiny, hardVsHard, seededRandom(42)),
    )
  })

  it('nenhum bot propõe lance ilegal, no tiny-city e no Rio, em qualquer dificuldade', () => {
    fc.assert(
      fc.property(arbitraryScenario, fc.integer(), (scenario, seed) => {
        for (const graph of [tiny, rio]) {
          const outcome = simulateGame(graph, scenario, seededRandom(seed))
          expect(outcome).toMatchObject({ ok: true })
        }
      }),
      { numRuns: 40 },
    )
  })

  it('sem estações de início para todas as peças, avisa em vez de jogar', () => {
    const outcome = simulateGame(
      tiny,
      { ...hardVsHard, detectives: 5, police: 20 },
      seededRandom(1),
    )

    expect(outcome).toMatchObject({ ok: false, error: { type: 'NotEnoughStartStations' } })
  })
})

describe('Simulador: várias partidas', () => {
  it('soma as vitórias do fugitivo, os motivos de fim e a duração das partidas', () => {
    const simulated = runSimulation(tiny, hardVsHard, { games: 12, random: seededRandom(3) })
    if (!simulated.ok) throw new Error(JSON.stringify(simulated.error))
    const summary = simulated.value

    expect(summary.games).toBe(12)
    const reasons = Object.values(summary.reasons).reduce((sum, count) => sum + count, 0)
    expect(reasons).toBe(12)
    const fugitiveReasons =
      summary.reasons['fugitive-escaped'] + summary.reasons['detectives-stuck']
    expect(summary.fugitiveWins).toBe(fugitiveReasons)
    expect(summary.averageRounds).toBeGreaterThan(0)
  })
})
