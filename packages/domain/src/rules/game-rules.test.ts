import { describe, expect, it } from 'vitest'
import { BASE_RULES, fugitiveBlackTickets, validateRules, type GameRules } from './game-rules'

const invalid = (problem: string) => ({ ok: false, error: { type: 'InvalidRules', problem } })

describe('GameRules — valores da regra base', () => {
  it('a partida dura 24 rodadas, com aparições nas rodadas 3, 8, 13, 18 e 24', () => {
    expect(BASE_RULES.maxRounds).toBe(24)
    expect(BASE_RULES.revealRounds).toEqual([3, 8, 13, 18, 24])
  })

  it('cada detetive recebe 10 bilhetes de táxi, 8 de ônibus e 4 de metrô', () => {
    expect(BASE_RULES.detectiveTickets).toEqual({ taxi: 10, bus: 8, metro: 4 })
  })

  it('o fugitivo recebe 4 de táxi, 3 de ônibus, 3 de metrô e 2 movimentos duplos', () => {
    expect(BASE_RULES.fugitiveTickets).toEqual({ taxi: 4, bus: 3, metro: 3 })
    expect(BASE_RULES.doubleMoves).toBe(2)
  })

  it('o fugitivo recebe um bilhete preto para cada detetive', () => {
    expect(fugitiveBlackTickets(BASE_RULES, 2)).toBe(2)
    expect(fugitiveBlackTickets(BASE_RULES, 5)).toBe(5)
  })

  it('a quantidade de bilhetes pretos pode ser fixada por variante', () => {
    expect(fugitiveBlackTickets({ ...BASE_RULES, blackTickets: 3 }, 5)).toBe(3)
  })

  it('a mesa tem de 2 a 5 detetives e, na regra base, nenhum policial', () => {
    expect(BASE_RULES.detectives).toEqual({ min: 2, max: 5 })
    expect(BASE_RULES.maxPolice).toBe(0)
  })
})

describe('GameRules — validação de variantes', () => {
  const variant = (changes: Partial<GameRules>) => validateRules({ ...BASE_RULES, ...changes })

  it('aceita a regra base e variantes coerentes', () => {
    expect(validateRules(BASE_RULES)).toEqual({ ok: true, value: BASE_RULES })
    expect(variant({ maxRounds: 10, revealRounds: [2, 5, 10], maxPolice: 3 }).ok).toBe(true)
  })

  it('rejeita partida sem rodadas', () => {
    expect(variant({ maxRounds: 0 })).toEqual(invalid('max-rounds'))
    expect(variant({ maxRounds: 2.5 })).toEqual(invalid('max-rounds'))
  })

  it('rejeita rodada de aparição fora do intervalo da partida', () => {
    expect(variant({ revealRounds: [0, 3] })).toEqual(invalid('reveal-rounds'))
    expect(variant({ revealRounds: [3, 25] })).toEqual(invalid('reveal-rounds'))
  })

  it('rejeita quantidades negativas de bilhetes', () => {
    expect(variant({ detectiveTickets: { taxi: -1, bus: 8, metro: 4 } })).toEqual(
      invalid('ticket-counts'),
    )
    expect(variant({ fugitiveTickets: { taxi: 4, bus: 3, metro: -3 } })).toEqual(
      invalid('ticket-counts'),
    )
    expect(variant({ blackTickets: -1 })).toEqual(invalid('ticket-counts'))
  })

  it('rejeita faixa de detetives impossível', () => {
    expect(variant({ detectives: { min: 0, max: 5 } })).toEqual(invalid('detective-range'))
    expect(variant({ detectives: { min: 4, max: 3 } })).toEqual(invalid('detective-range'))
  })

  it('rejeita número negativo de policiais ou de movimentos duplos', () => {
    expect(variant({ maxPolice: -1 })).toEqual(invalid('police'))
    expect(variant({ doubleMoves: -1 })).toEqual(invalid('double-moves'))
  })
})
