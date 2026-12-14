import {
  evolve,
  legalMoves,
  nextPossibleLocations,
  reachableMoves,
  withdrawTicket,
  type ActiveGame,
  type CityGraph,
  type DoubleMoveFugitive,
  type Move,
  type MoveFugitive,
  type StationId,
  type TicketWallet,
} from '@foragido/domain'
import type { Scored } from './choose'
import { detectiveDistances } from './distances'

export type FugitiveCommand = MoveFugitive | DoubleMoveFugitive

/** Os pesos da nota do fugitivo (ADR-0008). */
const WEIGHTS = {
  /** Parar onde um detetive alcança na próxima vez. */
  danger: -100,
  /** Por lance de distância até o detetive mais próximo (até `DISTANCE_CAP`). */
  distance: 3,
  /** Por bit de incerteza: log2 do número de estações onde os detetives o acham. */
  uncertainty: 2,
  /** Por saída disponível na vez seguinte (até `MOBILITY_CAP`). */
  mobility: 0.5,
  /** Custo de cada bilhete preto gasto. */
  black: 2.5,
  /** Custo de uma carta de movimento duplo. */
  double: 6,
} as const
const DISTANCE_CAP = 4
const MOBILITY_CAP = 6

/**
 * As opções do fugitivo na vez dele, com as notas. `possible` é onde os detetives acham que ele
 * pode estar agora. Os movimentos duplos só entram quando todo lance simples para ao alcance de
 * um detetive.
 */
export function fugitiveOptions(
  graph: CityGraph,
  state: ActiveGame,
  possible: readonly StationId[],
): Scored<FugitiveCommand>[] {
  const occupied = new Set(state.detectives.map((detective) => detective.station))
  const reach = detectivesReach(graph, state)
  const distances = detectiveDistances(graph)
  const revealed = (round: number) => state.rules.revealRounds.includes(round)

  /** A nota de fazer os lances de `path`, ficando com `wallet` e deixando `afterwards` aos detetives. */
  function rate(path: readonly Move[], wallet: TicketWallet, afterwards: readonly StationId[]) {
    const to = (path.at(-1) as Move).to
    const nearest = Math.min(
      DISTANCE_CAP,
      ...state.detectives.map((detective) => distances.between(detective.station, to)),
    )
    const exits = new Set(
      reachableMoves(graph, { station: to, wallet, isFugitive: true, blocked: occupied }).map(
        (move) => move.to,
      ),
    )
    const blacks = path.filter((move) => move.ticket === 'black').length
    return (
      (reach.has(to) ? WEIGHTS.danger : 0) +
      WEIGHTS.distance * nearest +
      WEIGHTS.uncertainty * Math.log2(Math.max(1, afterwards.length)) +
      WEIGHTS.mobility * Math.min(MOBILITY_CAP, exits.size) -
      WEIGHTS.black * blacks
    )
  }

  const after = (from: readonly StationId[], move: Move, round: number) =>
    revealed(round) ? [move.to] : nextPossibleLocations(graph, from, move.ticket, occupied)

  const moves = legalMoves(graph, state, { role: 'fugitive' })
  const singles = moves.map((move): Scored<FugitiveCommand> => ({
    option: { type: 'MoveFugitive', move },
    score: rate(
      [move],
      withdrawTicket(state.fugitive.wallet, move.ticket),
      after(possible, move, state.round),
    ),
  }))
  const cornered = moves.every((move) => reach.has(move.to))
  const canDouble = state.fugitive.doubleMoves > 0 && state.round < state.rules.maxRounds
  if (!cornered || !canDouble) return singles

  const doubles = moves.flatMap((first) => {
    const midway = evolve(state, { type: 'FugitiveMoved', round: state.round, ...first })
    if (midway.status !== 'in-progress') return []
    const halfway = after(possible, first, state.round)
    return legalMoves(graph, midway, { role: 'fugitive' }).map(
      (second): Scored<FugitiveCommand> => ({
        option: { type: 'DoubleMoveFugitive', first, second },
        score:
          rate(
            [first, second],
            withdrawTicket(midway.fugitive.wallet, second.ticket),
            after(halfway, second, state.round + 1),
          ) - WEIGHTS.double,
      }),
    )
  })
  return [...singles, ...doubles]
}

/** As estações que algum detetive (ou policial) alcança no próximo lance. */
function detectivesReach(graph: CityGraph, state: ActiveGame): Set<StationId> {
  const reach = new Set<StationId>()
  for (const detective of state.detectives) {
    const mover = { ...detective, isFugitive: false, blocked: new Set<StationId>() }
    for (const move of reachableMoves(graph, mover)) reach.add(move.to)
  }
  return reach
}
