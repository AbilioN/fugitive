import type { CityGraph } from '../map/city-graph'
import { validateRules } from '../rules/game-rules'
import { err, ok, type Result } from '../shared/result'
import type { GameCommand, MoveFugitive, StartGame } from './commands'
import type { GameError, InvalidSetupError } from './errors'
import type { GameEvent } from './events'
import { validateMove } from './legal-moves'
import type { ActiveGame, GameState } from './state'

export type Decision = Result<GameEvent[], GameError>

/** Valida um comando contra o estado e devolve os fatos que ele produz. */
export function decide(graph: CityGraph, state: GameState, command: GameCommand): Decision {
  switch (command.type) {
    case 'StartGame':
      return startGame(graph, state, command)
    case 'MoveFugitive':
      return moveFugitive(graph, state, command)
  }
}

function moveFugitive(graph: CityGraph, state: GameState, { move }: MoveFugitive): Decision {
  const game = requireActive(state)
  if (!game.ok) return game
  if (game.value.turn.actor !== 'fugitive') return err({ type: 'NotYourTurn' })
  const valid = validateMove(graph, game.value, { role: 'fugitive' }, move)
  if (!valid.ok) return valid
  return ok([{ type: 'FugitiveMoved', round: game.value.round, ticket: move.ticket, to: move.to }])
}

function requireActive(state: GameState): Result<ActiveGame, GameError> {
  if (state.status === 'not-started') return err({ type: 'GameNotStarted' })
  if (state.status === 'ended') return err({ type: 'GameOver' })
  return ok(state)
}

function startGame(graph: CityGraph, state: GameState, command: StartGame): Decision {
  if (state.status !== 'not-started') return err({ type: 'GameAlreadyStarted' })
  const rules = validateRules(command.rules)
  if (!rules.ok) return rules

  const invalid = (problem: InvalidSetupError['problem']) =>
    err<InvalidSetupError>({ type: 'InvalidSetup', problem })
  const detectives = command.detectives.filter((detective) => detective.kind === 'detective')
  const police = command.detectives.filter((detective) => detective.kind === 'police')
  const stations = [command.fugitive, ...command.detectives.map((detective) => detective.station)]

  if (detectives.length < rules.value.detectives.min) return invalid('detective-count')
  if (detectives.length > rules.value.detectives.max) return invalid('detective-count')
  if (police.length > rules.value.maxPolice) return invalid('police-count')
  if (hasDuplicates(command.detectives.map((detective) => detective.id))) {
    return invalid('duplicate-id')
  }
  if (hasDuplicates(stations)) return invalid('duplicate-station')
  if (!stations.every((station) => graph.startStations.includes(station))) {
    return invalid('not-a-start-station')
  }

  return ok([
    {
      type: 'GameStarted',
      mapId: graph.id,
      rules: command.rules,
      fugitiveStation: command.fugitive,
      detectives: command.detectives,
    },
  ])
}

function hasDuplicates(values: readonly unknown[]): boolean {
  return new Set(values).size !== values.length
}
