import { err, ok, type Result } from '../shared/result'
import type { BasicTicketType } from '../tickets/ticket'

export type BasicTicketCounts = Readonly<Record<BasicTicketType, number>>

/** Todos os números das regras. Variantes são só outros valores (docs/regras.md §10). */
export interface GameRules {
  readonly maxRounds: number
  /** Rodadas em que o fugitivo revela a estação depois de se mover. */
  readonly revealRounds: readonly number[]
  readonly detectives: { readonly min: number; readonly max: number }
  /** Policiais extras do modo policial. 0 desliga o modo. */
  readonly maxPolice: number
  readonly detectiveTickets: BasicTicketCounts
  readonly fugitiveTickets: BasicTicketCounts
  /** `'one-per-detective'`: um bilhete preto por detetive (policiais não contam). */
  readonly blackTickets: 'one-per-detective' | number
  readonly doubleMoves: number
}

export const BASE_RULES: GameRules = {
  maxRounds: 24,
  revealRounds: [3, 8, 13, 18, 24],
  detectives: { min: 2, max: 5 },
  maxPolice: 0,
  detectiveTickets: { taxi: 10, bus: 8, metro: 4 },
  fugitiveTickets: { taxi: 4, bus: 3, metro: 3 },
  blackTickets: 'one-per-detective',
  doubleMoves: 2,
}

/**
 * O que uma cidade pode mudar nas regras base (ADR-0010). A faixa de detetives e os policiais são
 * limites da sala, e não da cidade.
 */
export type CityRuleOverrides = Partial<
  Pick<
    GameRules,
    | 'maxRounds'
    | 'revealRounds'
    | 'detectiveTickets'
    | 'fugitiveTickets'
    | 'blackTickets'
    | 'doubleMoves'
  >
>

export interface InvalidRulesError {
  readonly type: 'InvalidRules'
  readonly problem:
    'max-rounds' | 'reveal-rounds' | 'ticket-counts' | 'detective-range' | 'police' | 'double-moves'
}

export function fugitiveBlackTickets(rules: GameRules, detectiveCount: number): number {
  return rules.blackTickets === 'one-per-detective' ? detectiveCount : rules.blackTickets
}

export function validateRules(rules: GameRules): Result<GameRules, InvalidRulesError> {
  const invalid = (problem: InvalidRulesError['problem']) =>
    err<InvalidRulesError>({ type: 'InvalidRules', problem })

  if (!isCount(rules.maxRounds) || rules.maxRounds < 1) return invalid('max-rounds')
  if (
    !rules.revealRounds.every((round) => isCount(round) && round >= 1 && round <= rules.maxRounds)
  ) {
    return invalid('reveal-rounds')
  }
  const counts = [
    ...Object.values(rules.detectiveTickets),
    ...Object.values(rules.fugitiveTickets),
    ...(rules.blackTickets === 'one-per-detective' ? [] : [rules.blackTickets]),
  ]
  if (!counts.every(isCount)) return invalid('ticket-counts')
  const { min, max } = rules.detectives
  if (!isCount(min) || !isCount(max) || min < 1 || min > max) return invalid('detective-range')
  if (!isCount(rules.maxPolice)) return invalid('police')
  if (!isCount(rules.doubleMoves)) return invalid('double-moves')
  return ok(rules)
}

function isCount(value: number): boolean {
  return Number.isInteger(value) && value >= 0
}
