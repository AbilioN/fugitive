import type { CityGraph } from '../map/city-graph'
import { validateRules } from '../rules/game-rules'
import { err, ok, type Result } from '../shared/result'
import { withdrawTicket } from '../tickets/ticket-wallet'
import type {
  DoubleMoveFugitive,
  GameCommand,
  MoveDetective,
  MoveFugitive,
  StartGame,
} from './commands'
import type { GameError, InvalidSetupError } from './errors'
import type { GameEvent } from './events'
import { evolve } from './evolve'
import { legalMoves, validateMove } from './legal-moves'
import type { Move } from './move'
import type { ActiveGame, GameState } from './state'

export type Decision = Result<GameEvent[], GameError>

/** Valida um comando contra o estado e devolve os fatos que ele produz. */
export function decide(graph: CityGraph, state: GameState, command: GameCommand): Decision {
  switch (command.type) {
    case 'StartGame':
      return startGame(graph, state, command)
    case 'MoveFugitive':
      return moveFugitive(graph, state, command)
    case 'DoubleMoveFugitive':
      return doubleMoveFugitive(graph, state, command)
    case 'MoveDetective':
      return moveDetective(graph, state, command)
  }
}

function moveFugitive(graph: CityGraph, state: GameState, { move }: MoveFugitive): Decision {
  const game = requireActive(state)
  if (!game.ok) return game
  if (game.value.turn.actor !== 'fugitive') return err({ type: 'NotYourTurn' })
  const valid = validateMove(graph, game.value, { role: 'fugitive' }, move)
  if (!valid.ok) return valid
  return settle(graph, game.value, fugitiveStep(game.value, game.value.round, move))
}

function doubleMoveFugitive(
  graph: CityGraph,
  state: GameState,
  { first, second }: DoubleMoveFugitive,
): Decision {
  const game = requireActive(state)
  if (!game.ok) return game
  const { turn, round, rules, fugitive } = game.value
  if (turn.actor !== 'fugitive') return err({ type: 'NotYourTurn' })
  if (fugitive.doubleMoves < 1) return err({ type: 'DoubleMoveUnavailable', reason: 'no-cards' })
  if (round + 1 > rules.maxRounds) {
    return err({ type: 'DoubleMoveUnavailable', reason: 'round-limit' })
  }
  const firstValid = validateMove(graph, game.value, { role: 'fugitive' }, first)
  if (!firstValid.ok) return firstValid
  // A segunda jogada parte do destino da primeira, já sem o bilhete gasto nela.
  const midway: ActiveGame = {
    ...game.value,
    fugitive: {
      ...fugitive,
      station: first.to,
      wallet: withdrawTicket(fugitive.wallet, first.ticket),
    },
  }
  const secondValid = validateMove(graph, midway, { role: 'fugitive' }, second)
  if (!secondValid.ok) return secondValid
  return settle(graph, game.value, [
    { type: 'DoubleMoveUsed', round },
    ...fugitiveStep(game.value, round, first),
    ...fugitiveStep(game.value, round + 1, second),
  ])
}

/** O movimento do fugitivo numa rodada e, se for rodada de aparição, a revelação da estação. */
function fugitiveStep(game: ActiveGame, round: number, move: Move): GameEvent[] {
  const moved: GameEvent = { type: 'FugitiveMoved', round, ticket: move.ticket, to: move.to }
  if (!game.rules.revealRounds.includes(round)) return [moved]
  return [moved, { type: 'FugitiveRevealed', round, station: move.to }]
}

function moveDetective(
  graph: CityGraph,
  state: GameState,
  { detectiveId, move }: MoveDetective,
): Decision {
  const game = requireActive(state)
  if (!game.ok) return game
  const { turn, detectives } = game.value
  const detective = turn.actor === 'detectives' ? detectives[turn.index] : undefined
  if (detective?.id !== detectiveId) return err({ type: 'NotYourTurn' })
  const valid = validateMove(graph, game.value, { role: 'detective', id: detectiveId }, move)
  if (!valid.ok) return valid
  return settle(graph, game.value, [
    {
      type: 'DetectiveMoved',
      detectiveId,
      ticket: move.ticket,
      from: detective.station,
      to: move.to,
    },
  ])
}

/**
 * Acrescenta as consequências automáticas de um lance (ADR-0003), para a partida nunca ficar
 * parada esperando uma decisão impossível: captura; detetive sem movimento → pulado; fim da fase
 * dos detetives → todos travados, última rodada ou próxima rodada; fugitivo sem saída na sua vez.
 */
function settle(graph: CityGraph, state: GameState, events: GameEvent[]): Decision {
  const all = [...events]
  let current: GameState = events.reduce(evolve, state)
  const emit = (event: GameEvent) => {
    all.push(event)
    current = evolve(current, event)
  }
  while (current.status === 'in-progress') {
    const { turn, detectives, round, fugitive, rules } = current
    if (detectives.some((detective) => detective.station === fugitive.station)) {
      emit({ type: 'GameEnded', winner: 'detectives', reason: 'captured' })
      break
    }
    if (turn.actor === 'fugitive') {
      if (legalMoves(graph, current, { role: 'fugitive' }).length === 0) {
        emit({ type: 'GameEnded', winner: 'detectives', reason: 'fugitive-trapped' })
      }
      break
    }
    const next = detectives[turn.index]
    if (!next) {
      if (turn.moved === 0) {
        emit({ type: 'GameEnded', winner: 'fugitive', reason: 'detectives-stuck' })
      } else if (round >= rules.maxRounds) {
        emit({ type: 'GameEnded', winner: 'fugitive', reason: 'fugitive-escaped' })
      } else {
        emit({ type: 'RoundAdvanced', round: round + 1 })
      }
      continue
    }
    if (legalMoves(graph, current, { role: 'detective', id: next.id }).length > 0) break
    emit({ type: 'DetectiveSkipped', detectiveId: next.id, round })
  }
  return ok(all)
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

  return settle(graph, state, [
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
