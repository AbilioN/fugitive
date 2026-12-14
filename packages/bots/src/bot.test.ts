import {
  BASE_RULES,
  gameDecider,
  legalMoves,
  stationId,
  type ActiveGame,
  type GameCommand,
  type GameEvent,
} from '@foragido/domain'
import { aGame, aGraph, asActive, play, seededRandom, tinyCity } from '@foragido/domain/testing'
import { describe, expect, it } from 'vitest'
import { botCommand } from './bot'

const graph = tinyCity()
const game = gameDecider(graph)

function started(fugitive: number): { state: ActiveGame; events: GameEvent[] } {
  const begin: GameCommand = {
    type: 'StartGame',
    rules: BASE_RULES,
    fugitive: stationId(fugitive),
    detectives: [
      { id: 'd1', kind: 'detective', station: stationId(9) },
      { id: 'd2', kind: 'detective', station: stationId(16) },
    ],
  }
  const { state, events } = play(game, game.initialState, begin)
  return { state: asActive(state), events }
}

describe('Bot: o comando da vez', () => {
  it('na vez do fugitivo, joga um lance do fugitivo que o domínio aceita', () => {
    const { state, events } = started(1)

    const command = botCommand(graph, state, events, 'hard', seededRandom(1))

    expect(['MoveFugitive', 'DoubleMoveFugitive']).toContain(command.type)
    expect(game.decide(state, command).ok).toBe(true)
  })

  it('na vez dos detetives, joga a peça da vez com um lance que o domínio aceita', () => {
    const begin = started(1)
    const moved = play(
      game,
      begin.state,
      botCommand(graph, begin.state, begin.events, 'hard', seededRandom(1)),
    )
    const state = asActive(moved.state)

    const command = botCommand(
      graph,
      state,
      [...begin.events, ...moved.events],
      'hard',
      seededRandom(1),
    )

    expect(command).toMatchObject({ type: 'MoveDetective', detectiveId: 'd1' })
    expect(game.decide(state, command).ok).toBe(true)
  })

  it('o bot detetive não trapaceia: com o mesmo sorteio, joga igual se só o trajeto secreto muda', () => {
    const afterTaxi = (start: number, avoid?: number) => {
      const begin = started(start)
      const taxi = legalMoves(graph, begin.state, { role: 'fugitive' }).find(
        (move) => move.ticket === 'taxi' && move.to !== avoid,
      )
      if (!taxi) throw new Error('sem táxi')
      const moved = play(game, begin.state, { type: 'MoveFugitive', move: taxi })
      return { state: asActive(moved.state), events: [...begin.events, ...moved.events] }
    }
    const first = afterTaxi(1)
    const second = afterTaxi(3, first.state.fugitive.station)

    for (const difficulty of ['easy', 'medium', 'hard'] as const) {
      expect(botCommand(graph, first.state, first.events, difficulty, seededRandom(5))).toEqual(
        botCommand(graph, second.state, second.events, difficulty, seededRandom(5)),
      )
    }
  })

  it('o fugitivo fácil não usa o preto nem o movimento duplo de propósito', () => {
    // Na linha 1 — … — 5, cercado em 3: o difícil fugiria com o movimento duplo.
    const line = aGraph().withTaxi(1, 2).withTaxi(2, 3).withTaxi(3, 4).withTaxi(4, 5).build()
    const state = aGame().withFugitiveAt(3).withDetectivesAt(1, 5).build()

    expect(botCommand(line, state, [], 'hard', seededRandom(3)).type).toBe('DoubleMoveFugitive')
    for (let seed = 0; seed < 20; seed++) {
      const command = botCommand(line, state, [], 'easy', seededRandom(seed))
      expect(command.type === 'MoveFugitive' && command.move.ticket).toBe('taxi')
    }
  })
})
