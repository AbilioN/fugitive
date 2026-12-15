import { BASE_RULES } from '@foragido/domain'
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
      map: { id: 'tiny-city', name: 'Tiny City', rules: BASE_RULES, recommendedDetectives: null },
      command: 'pnpm sim --map tiny-city',
      summaries: [summary(2, 80), summary(4, 47)],
    })

    expect(report).toContain('# Equilíbrio: Tiny City')
    expect(report).toContain('pnpm sim --map tiny-city')
    expect(report).toMatch(/^\| 2 \| 100 \| Difícil \| Difícil \| 80% \| 71–87% \| acima \|/m)
    expect(report).toMatch(/\| 17,3 \|$/m)
    expect(report).toMatch(/^\| 4 \| 100 \| Difícil \| Difícil \| 47% \| 38–57% \| sim \|/m)
  })

  it('cita as regras da cidade e os detetives indicados, para ler a tabela com elas (ADR-0010)', () => {
    const rules = {
      ...BASE_RULES,
      maxRounds: 20,
      revealRounds: [3, 8, 13, 18, 20],
      detectiveTickets: { taxi: 9, bus: 6, metro: 3 },
      fugitiveTickets: { taxi: 4, bus: 3, metro: 2 },
      blackTickets: 2,
      doubleMoves: 1,
    }
    const report = markdownReport({
      map: { id: 'variante', name: 'Variante', rules, recommendedDetectives: { min: 2, max: 2 } },
      command: 'pnpm sim --map variante',
      summaries: [summary(2, 50)],
    })

    expect(report).toContain(
      'Regras do mapa: 20 rodadas, com aparições nas rodadas 3, 8, 13, 18 e 20.',
    )
    expect(report).toContain('Bilhetes de cada detetive: 9 de táxi, 6 de ônibus e 3 de metrô.')
    expect(report).toContain(
      'Bilhetes do fugitivo: 4 de táxi, 3 de ônibus, 2 de metrô, 2 pretos e 1 movimento duplo.',
    )
    expect(report).toContain('Indicado para 2 detetives.')
  })

  it('nas regras base, o fugitivo tem um bilhete preto por detetive', () => {
    const report = markdownReport({
      map: {
        id: 'base',
        name: 'Base',
        rules: BASE_RULES,
        recommendedDetectives: { min: 3, max: 4 },
      },
      command: 'pnpm sim --map base',
      summaries: [summary(3, 50)],
    })

    expect(report).toContain(
      'Regras do mapa: 24 rodadas, com aparições nas rodadas 3, 8, 13, 18 e 24.',
    )
    expect(report).toContain(
      'Bilhetes do fugitivo: 4 de táxi, 3 de ônibus, 3 de metrô, um preto por detetive e 2 movimentos duplos.',
    )
    expect(report).toContain('Indicado para 3 a 4 detetives.')
  })
})
