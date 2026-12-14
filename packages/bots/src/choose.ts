import type { BotDifficulty, RandomSource } from '@foragido/domain'

/** Uma opção de lance e a nota que a heurística deu a ela. */
export interface Scored<T> {
  readonly option: T
  readonly score: number
}

/** No médio, o peso de cada um dos 3 melhores lances no sorteio. */
const MEDIUM_WEIGHTS = [3, 2, 1] as const
/** No fácil, a chance de jogar um lance qualquer em vez de um dos melhores. */
const EASY_RANDOM_SHARE = 0.5

/**
 * A dificuldade só muda a escolha (ADR-0008): o difícil joga o melhor lance, o médio sorteia
 * entre os 3 melhores e o fácil, metade das vezes, joga um lance qualquer.
 */
export function choose<T>(
  scored: readonly Scored<T>[],
  difficulty: BotDifficulty,
  random: RandomSource,
): T {
  if (scored.length === 0) {
    throw new Error('Não há lance para escolher: o domínio pula quem não pode se mover.')
  }
  // A ordenação é estável: num empate, vale a ordem em que os lances foram listados.
  const ranked = [...scored].sort((a, b) => b.score - a.score)
  switch (difficulty) {
    case 'hard': {
      const top = ranked[0]?.score
      return uniform(
        ranked.filter((candidate) => candidate.score === top),
        random,
      )
    }
    case 'medium':
      return weighted(ranked, random)
    case 'easy':
      return random() < EASY_RANDOM_SHARE ? uniform(scored, random) : weighted(ranked, random)
  }
}

function uniform<T>(candidates: readonly Scored<T>[], random: RandomSource): T {
  return (candidates[Math.floor(random() * candidates.length)] as Scored<T>).option
}

/** Sorteia entre os primeiros de `ranked`, com os pesos do médio. */
function weighted<T>(ranked: readonly Scored<T>[], random: RandomSource): T {
  const weights = MEDIUM_WEIGHTS.slice(0, ranked.length)
  let draw = random() * weights.reduce((sum, weight) => sum + weight, 0)
  for (const [index, weight] of weights.entries()) {
    draw -= weight
    if (draw < 0) return (ranked[index] as Scored<T>).option
  }
  return (ranked[weights.length - 1] as Scored<T>).option
}
