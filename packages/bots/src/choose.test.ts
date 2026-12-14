import { describe, expect, it } from 'vitest'
import { choose, type Scored } from './choose'

/** Uma fonte de aleatoriedade que devolve os valores dados, em ordem. */
const drawing =
  (...values: number[]) =>
  () =>
    values.shift() ?? 0

const options: Scored<string>[] = [
  { option: 'terceiro', score: 3 },
  { option: 'melhor', score: 9 },
  { option: 'quinto', score: 1 },
  { option: 'segundo', score: 5 },
  { option: 'quarto', score: 2 },
]

describe('Escolha do lance pela dificuldade', () => {
  it('no difícil, escolhe sempre o lance de maior nota', () => {
    expect(choose(options, 'hard', drawing(0.99))).toBe('melhor')
  })

  it('no difícil, um empate entre os melhores é decidido no sorteio', () => {
    const tied: Scored<string>[] = [
      { option: 'a', score: 4 },
      { option: 'b', score: 4 },
      { option: 'c', score: 1 },
    ]

    expect(choose(tied, 'hard', drawing(0))).toBe('a')
    expect(choose(tied, 'hard', drawing(0.99))).toBe('b')
  })

  it('no médio, sorteia entre os 3 melhores, com mais peso para o melhor', () => {
    expect(choose(options, 'medium', drawing(0))).toBe('melhor')
    expect(choose(options, 'medium', drawing(0.6))).toBe('segundo')
    expect(choose(options, 'medium', drawing(0.99))).toBe('terceiro')
  })

  it('no fácil, metade das vezes vale qualquer lance', () => {
    expect(choose(options, 'easy', drawing(0.2, 0.99))).toBe('quarto')
    expect(choose(options, 'easy', drawing(0.7, 0))).toBe('melhor')
  })

  it('sem nenhuma opção, não há o que escolher', () => {
    expect(() => choose([], 'hard', drawing(0))).toThrow()
  })
})
