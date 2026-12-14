import { describe, expect, it } from 'vitest'
import { markdownReport, wilsonInterval } from './report'
import type { Summary } from './simulate'

const summary = (detectives: number, fugitiveWins: number): Summary => ({
  scenario: { detectives, police: 0, fugitive: 'hard', detectiveBots: 'hard' },
  games: 100,
  fugitiveWins,
  reasons: {
    captured: 100 - fugitiveWins,
    'fugitive-trapped': 0,
    'fugitive-escaped': fugitiveWins,
    'detectives-stuck': 0,
  },
  averageRounds: 17.25,
})

describe('Relatório de equilíbrio', () => {
  it('o intervalo de 95% de Wilson cerca a taxa observada', () => {
    const [low, high] = wilsonInterval(50, 100)

    expect(low).toBeCloseTo(0.404, 3)
    expect(high).toBeCloseTo(0.596, 3)
    expect(wilsonInterval(0, 10)[0]).toBe(0)
    expect(wilsonInterval(0, 0)).toEqual([0, 1])
  })

  it('tem uma linha por cenário, com a taxa, o intervalo e se está no alvo de 40–55%', () => {
    const report = markdownReport({
      map: { id: 'tiny-city', name: 'Tiny City' },
      command: 'pnpm sim --map tiny-city',
      summaries: [summary(2, 80), summary(4, 47)],
    })

    expect(report).toContain('# Equilíbrio: Tiny City')
    expect(report).toContain('pnpm sim --map tiny-city')
    expect(report).toMatch(/^\| 2 \| 100 \| Difícil \| Difícil \| 80% \| 71–87% \| acima \|/m)
    expect(report).toMatch(/\| 17,3 \|$/m)
    expect(report).toMatch(/^\| 4 \| 100 \| Difícil \| Difícil \| 47% \| 38–57% \| sim \|/m)
  })
})
