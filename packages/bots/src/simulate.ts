import {
  BASE_RULES,
  drawStartStations,
  err,
  gameDecider,
  ok,
  type BotDifficulty,
  type CityGraph,
  type EndReason,
  type GameCommand,
  type GameError,
  type GameEvent,
  type GameState,
  type RandomSource,
  type Result,
  type StationId,
  type Winner,
} from '@foragido/domain'
import { botCommand } from './bot'

/** Uma configuração de partida entre bots. */
export interface Scenario {
  /** Peças de detetive (2 a 5). */
  readonly detectives: number
  /** Policiais do modo policial. */
  readonly police: number
  readonly fugitive: BotDifficulty
  readonly detectiveBots: BotDifficulty
}

export interface GameOutcome {
  readonly winner: Winner
  readonly reason: EndReason
  /** A rodada em que a partida terminou. */
  readonly rounds: number
}

export type SimulationError =
  | {
      readonly type: 'NotEnoughStartStations'
      readonly available: number
      readonly requested: number
    }
  | { readonly type: 'BotMoveRejected'; readonly command: GameCommand; readonly error: GameError }

export interface Summary {
  readonly scenario: Scenario
  readonly games: number
  readonly fugitiveWins: number
  readonly reasons: Readonly<Record<EndReason, number>>
  /** A rodada média em que as partidas terminaram. */
  readonly averageRounds: number
}

/**
 * Joga uma partida inteira entre bots com o decider, a partir do sorteio das estações de início
 * (ADR-0008). Cada bot recebe só o que o papel dele sabe, pelo `botCommand`.
 */
export function simulateGame(
  graph: CityGraph,
  scenario: Scenario,
  random: RandomSource,
): Result<GameOutcome, SimulationError> {
  const game = gameDecider(graph)
  const pieces = scenario.detectives + scenario.police
  const drawn = drawStartStations(graph.startStations, 1 + pieces, random)
  if (!drawn.ok) return drawn
  const [fugitive, ...others] = drawn.value as [StationId, ...StationId[]]
  const kinds = [
    ...Array.from({ length: scenario.detectives }, (_, i) => ['detective', i + 1] as const),
    ...Array.from({ length: scenario.police }, (_, i) => ['police', i + 1] as const),
  ]
  const start: GameCommand = {
    type: 'StartGame',
    rules: { ...BASE_RULES, maxPolice: scenario.police },
    fugitive,
    detectives: kinds.map(([kind, number], index) => ({
      id: `${kind}-${String(number)}`,
      kind,
      station: others[index] as StationId,
    })),
  }

  let state: GameState = game.initialState
  const events: GameEvent[] = []
  let command: GameCommand = start
  // O domínio sempre termina a partida: a rodada avança a cada vez do fugitivo, até o limite.
  for (;;) {
    const decision = game.decide(state, command)
    if (!decision.ok) return err({ type: 'BotMoveRejected', command, error: decision.error })
    events.push(...decision.value)
    state = decision.value.reduce(game.evolve, state)
    if (state.status === 'ended') {
      return ok({ winner: state.winner, reason: state.reason, rounds: state.round })
    }
    if (state.status !== 'in-progress') throw new Error('A partida deveria ter começado.')
    const difficulty = state.turn.actor === 'fugitive' ? scenario.fugitive : scenario.detectiveBots
    command = botCommand(graph, state, events, difficulty, random)
  }
}

/** Joga `games` partidas do cenário e soma os resultados. */
export function runSimulation(
  graph: CityGraph,
  scenario: Scenario,
  { games, random }: { readonly games: number; readonly random: RandomSource },
): Result<Summary, SimulationError> {
  const reasons: Record<EndReason, number> = {
    captured: 0,
    'fugitive-trapped': 0,
    'fugitive-escaped': 0,
    'detectives-stuck': 0,
  }
  let fugitiveWins = 0
  let rounds = 0
  for (let played = 0; played < games; played++) {
    const outcome = simulateGame(graph, scenario, random)
    if (!outcome.ok) return outcome
    reasons[outcome.value.reason] += 1
    if (outcome.value.winner === 'fugitive') fugitiveWins += 1
    rounds += outcome.value.rounds
  }
  return ok({
    scenario,
    games,
    fugitiveWins,
    reasons,
    averageRounds: games === 0 ? 0 : rounds / games,
  })
}
