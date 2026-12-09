import { describe, expect, it } from 'vitest'
import { aGame } from '../testing/game-builder'
import { asActive, moveDetective, moveFugitive, play } from '../testing/play'
import { tinyCity } from '../testing/tiny-city'
import { gameDecider } from './game'

const game = gameDecider(tinyCity())

// Fugitivo em 1; detetives em 9 (d1) e 16 (d2), todos longe uns dos outros no tiny-city.
const newRound = () => aGame().withFugitiveAt(1).withDetectivesAt(9, 16).build()

describe('Rodada (regras §4)', () => {
  it('em cada rodada o fugitivo se move primeiro', () => {
    expect(game.decide(newRound(), moveDetective('d1', 10, 'taxi'))).toEqual({
      ok: false,
      error: { type: 'NotYourTurn' },
    })
  })

  it('depois dele, os detetives se movem em ordem fixa', () => {
    const { state } = play(game, newRound(), moveFugitive(2, 'taxi'))

    expect(game.decide(state, moveDetective('d2', 17, 'taxi'))).toEqual({
      ok: false,
      error: { type: 'NotYourTurn' },
    })
    expect(game.decide(state, moveDetective('d1', 10, 'taxi')).ok).toBe(true)
  })

  it('a vez passa ao detetive seguinte depois de cada movimento', () => {
    const { state } = play(
      game,
      newRound(),
      moveFugitive(2, 'taxi'),
      moveDetective('d1', 10, 'taxi'),
    )

    expect(asActive(state).turn).toEqual({ actor: 'detectives', index: 1, moved: 1 })
  })

  it('quando o último detetive joga, começa a rodada seguinte com a vez do fugitivo', () => {
    const { state, events } = play(
      game,
      newRound(),
      moveFugitive(2, 'taxi'),
      moveDetective('d1', 10, 'taxi'),
      moveDetective('d2', 17, 'taxi'),
    )

    expect(events.at(-1)).toEqual({ type: 'RoundAdvanced', round: 2 })
    expect(asActive(state).round).toBe(2)
    expect(asActive(state).turn).toEqual({ actor: 'fugitive' })
  })

  it('um detetive que não está na partida não joga', () => {
    const { state } = play(game, newRound(), moveFugitive(2, 'taxi'))

    expect(game.decide(state, moveDetective('x9', 10, 'taxi'))).toEqual({
      ok: false,
      error: { type: 'NotYourTurn' },
    })
  })
})
