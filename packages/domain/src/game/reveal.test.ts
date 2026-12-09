import { describe, expect, it } from 'vitest'
import { aGame } from '../testing/game-builder'
import { asActive, moveDetective, moveFugitive, play } from '../testing/play'
import { tinyCity } from '../testing/tiny-city'
import { gameDecider } from './game'

const game = gameDecider(tinyCity())

// Fugitivo em 1 (táxi até 2); detetives em 9 e 16.
const atRound = (round: number) =>
  aGame().withFugitiveAt(1).withDetectivesAt(9, 16).atRound(round).build()

describe('Aparições (regras §8)', () => {
  it.each([3, 8, 13, 18, 24])(
    'na rodada %i, o fugitivo revela a estação atual depois de se mover',
    (round) => {
      const { events } = play(game, atRound(round), moveFugitive(2, 'taxi'))

      expect(events.slice(0, 2)).toEqual([
        { type: 'FugitiveMoved', round, ticket: 'taxi', to: 2 },
        { type: 'FugitiveRevealed', round, station: 2 },
      ])
    },
  )

  it('a aparição fica registrada no diário daquela rodada', () => {
    const after = asActive(play(game, atRound(3), moveFugitive(2, 'taxi')).state)

    expect(after.log).toEqual([{ round: 3, ticket: 'taxi', revealedAt: 2 }])
  })

  it('nas demais rodadas, a posição não é revelada', () => {
    const { state, events } = play(game, atRound(2), moveFugitive(2, 'taxi'))

    expect(events.map((event) => event.type)).not.toContain('FugitiveRevealed')
    expect(asActive(state).lastRevealed).toBeNull()
  })

  it('a última posição revelada fica marcada até a próxima aparição', () => {
    const { state } = play(
      game,
      atRound(3),
      moveFugitive(2, 'taxi'),
      moveDetective('d1', 10, 'taxi'),
      moveDetective('d2', 17, 'taxi'),
      moveFugitive(1, 'taxi'),
    )

    expect(asActive(state).round).toBe(4)
    expect(asActive(state).lastRevealed).toBe(2)
  })

  it('as rodadas de aparição vêm das regras da partida (variante)', () => {
    const variant = aGame()
      .withFugitiveAt(1)
      .withDetectivesAt(9, 16)
      .withRules({ revealRounds: [1] })
      .build()

    const { events } = play(game, variant, moveFugitive(2, 'taxi'))

    expect(events).toContainEqual({ type: 'FugitiveRevealed', round: 1, station: 2 })
  })
})
