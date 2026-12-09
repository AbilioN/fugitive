import type {
  DoubleMoveFugitive,
  GameCommand,
  MoveDetective,
  MoveFugitive,
} from '../game/commands'
import type { GameEvent } from '../game/events'
import type { GameDecider } from '../game/game'
import type { ActiveGame, FinishedGame, GameState } from '../game/state'
import { stationId } from '../shared/station-id'
import type { TicketType } from '../tickets/ticket'

/** Aplica comandos em sequência (decide + evolve). Falha o teste se algum for rejeitado. */
export function play(
  decider: GameDecider,
  state: GameState,
  ...commands: GameCommand[]
): { state: GameState; events: GameEvent[] } {
  const events: GameEvent[] = []
  let current = state
  for (const command of commands) {
    const decision = decider.decide(current, command)
    if (!decision.ok) {
      throw new Error(
        `Comando rejeitado: ${JSON.stringify(command)} → ${JSON.stringify(decision.error)}`,
      )
    }
    events.push(...decision.value)
    current = decision.value.reduce((next, event) => decider.evolve(next, event), current)
  }
  return { state: current, events }
}

export function asActive(state: GameState): ActiveGame {
  if (state.status !== 'in-progress')
    throw new Error(`Esperava partida em andamento: ${state.status}`)
  return state
}

export function asFinished(state: GameState): FinishedGame {
  if (state.status !== 'ended') throw new Error(`Esperava partida encerrada: ${state.status}`)
  return state
}

export const moveFugitive = (to: number, ticket: TicketType): MoveFugitive => ({
  type: 'MoveFugitive',
  move: { to: stationId(to), ticket },
})

export const doubleMove = (
  first: readonly [number, TicketType],
  second: readonly [number, TicketType],
): DoubleMoveFugitive => ({
  type: 'DoubleMoveFugitive',
  first: { to: stationId(first[0]), ticket: first[1] },
  second: { to: stationId(second[0]), ticket: second[1] },
})

export const moveDetective = (
  detectiveId: string,
  to: number,
  ticket: TicketType,
): MoveDetective => ({
  type: 'MoveDetective',
  detectiveId,
  move: { to: stationId(to), ticket },
})
