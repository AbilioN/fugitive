import {
  BASE_RULES,
  gameDecider,
  legalMoves,
  possibleLocations,
  stationId,
  toPublicEvent,
  type ActiveGame,
  type GameCommand,
  type GameEvent,
} from '@foragido/domain'
import { asActive, play, tinyCity } from '@foragido/domain/testing'
import { describe, expect, it } from 'vitest'
import { detectiveKnowledge } from './knowledge'

const graph = tinyCity()
const game = gameDecider(graph)

/**
 * Começa com o fugitivo em `start` e os detetives em 9 e 16, e faz o fugitivo andar de táxi
 * (para uma estação diferente de `avoid`, se houver).
 */
function afterFugitiveTaxi(
  start: number,
  avoid?: number,
): { state: ActiveGame; events: GameEvent[] } {
  const begin: GameCommand = {
    type: 'StartGame',
    rules: BASE_RULES,
    fugitive: stationId(start),
    detectives: [
      { id: 'd1', kind: 'detective', station: stationId(9) },
      { id: 'd2', kind: 'detective', station: stationId(16) },
    ],
  }
  const started = play(game, game.initialState, begin)
  const taxi = legalMoves(graph, asActive(started.state), { role: 'fugitive' }).find(
    (move) => move.ticket === 'taxi' && move.to !== avoid,
  )
  if (!taxi) throw new Error(`sem táxi a partir de ${String(start)}`)
  const moved = play(game, started.state, { type: 'MoveFugitive', move: taxi })
  return { state: asActive(moved.state), events: [...started.events, ...moved.events] }
}

describe('O que os bots detetives sabem da partida', () => {
  it('não inclui a estação do fugitivo, só os bilhetes e os movimentos duplos dele', () => {
    const { state, events } = afterFugitiveTaxi(1)

    const knowledge = detectiveKnowledge(graph, state, events)

    expect(Object.keys(knowledge.fugitive).sort()).toEqual(['doubleMoves', 'wallet'])
    expect(knowledge.detectives.map((detective) => detective.station)).toEqual([9, 16])
    expect(knowledge.turn).toEqual(state.turn)
  })

  it('traz as posições possíveis calculadas só com os eventos públicos', () => {
    const { state, events } = afterFugitiveTaxi(1)

    const knowledge = detectiveKnowledge(graph, state, events)

    expect(knowledge.possible).toEqual(possibleLocations(graph, events.map(toPublicEvent)))
    expect(knowledge.possible).toContain(state.fugitive.station)
  })

  it('o bot detetive não trapaceia: partidas que só diferem no trajeto secreto dão o mesmo conhecimento', () => {
    const first = afterFugitiveTaxi(1)
    const second = afterFugitiveTaxi(3, first.state.fugitive.station)
    expect(first.state.fugitive.station).not.toBe(second.state.fugitive.station)

    expect(detectiveKnowledge(graph, first.state, first.events)).toEqual(
      detectiveKnowledge(graph, second.state, second.events),
    )
  })
})
