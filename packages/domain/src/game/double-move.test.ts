import { describe, expect, it } from 'vitest'
import { aGame } from '../testing/game-builder'
import { asActive, doubleMove, moveDetective, play } from '../testing/play'
import { tinyCity } from '../testing/tiny-city'
import { ticketCount } from '../tickets/ticket-wallet'
import { gameDecider } from './game'

const game = gameDecider(tinyCity())

// No tiny-city: 1 —táxi— 2 —metrô— 14; 2 —táxi— 3. Detetives longe, em 9 e 16.
const fugitiveAtOne = (round = 1) =>
  aGame().withFugitiveAt(1).withDetectivesAt(9, 16).atRound(round).build()

describe('Movimento duplo (regras §7)', () => {
  it('o fugitivo faz dois movimentos seguidos, gastando um bilhete em cada um', () => {
    const { state, events } = play(game, fugitiveAtOne(), doubleMove([2, 'taxi'], [14, 'metro']))
    const after = asActive(state)

    expect(events.slice(0, 3)).toEqual([
      { type: 'DoubleMoveUsed', round: 1 },
      { type: 'FugitiveMoved', round: 1, ticket: 'taxi', to: 2 },
      { type: 'FugitiveMoved', round: 2, ticket: 'metro', to: 14 },
    ])
    expect(after.fugitive.station).toBe(14)
    expect(ticketCount(after.fugitive.wallet, 'taxi')).toBe(3)
    expect(ticketCount(after.fugitive.wallet, 'metro')).toBe(2)
  })

  it('gasta uma carta de movimento duplo', () => {
    const after = asActive(
      play(game, fugitiveAtOne(), doubleMove([2, 'taxi'], [14, 'metro'])).state,
    )

    expect(after.fugitive.doubleMoves).toBe(1)
  })

  it('os dois movimentos entram no diário como rodadas separadas', () => {
    const after = asActive(
      play(game, fugitiveAtOne(), doubleMove([2, 'taxi'], [14, 'metro'])).state,
    )

    expect(after.log).toEqual([
      { round: 1, ticket: 'taxi' },
      { round: 2, ticket: 'metro' },
    ])
    expect(after.round).toBe(2)
  })

  it('depois do movimento duplo, os detetives jogam uma vez só', () => {
    const { state, events } = play(
      game,
      fugitiveAtOne(),
      doubleMove([2, 'taxi'], [14, 'metro']),
      moveDetective('d1', 10, 'taxi'),
      moveDetective('d2', 17, 'taxi'),
    )

    expect(events.at(-1)).toEqual({ type: 'RoundAdvanced', round: 3 })
    expect(asActive(state).turn).toEqual({ actor: 'fugitive' })
  })

  it('se a segunda jogada cai numa rodada de aparição, revela a posição final', () => {
    const { events } = play(game, fugitiveAtOne(2), doubleMove([2, 'taxi'], [14, 'metro']))

    expect(events).toContainEqual({ type: 'FugitiveRevealed', round: 3, station: 14 })
  })

  it('se a primeira jogada cai numa rodada de aparição, revela a posição intermediária', () => {
    const { state, events } = play(game, fugitiveAtOne(3), doubleMove([2, 'taxi'], [14, 'metro']))

    expect(events).toContainEqual({ type: 'FugitiveRevealed', round: 3, station: 2 })
    expect(events.map((event) => event.type)).toEqual([
      'DoubleMoveUsed',
      'FugitiveMoved',
      'FugitiveRevealed',
      'FugitiveMoved',
    ])
    expect(asActive(state).lastRevealed).toBe(2)
  })

  it('não pode ser usado sem cartas de movimento duplo', () => {
    const noCards = aGame().withFugitiveAt(1).withDetectivesAt(9, 16).withDoubleMoves(0).build()

    expect(game.decide(noCards, doubleMove([2, 'taxi'], [14, 'metro']))).toEqual({
      ok: false,
      error: { type: 'DoubleMoveUnavailable', reason: 'no-cards' },
    })
  })

  it('não pode ser usado se a segunda jogada passar do limite de rodadas', () => {
    expect(game.decide(fugitiveAtOne(24), doubleMove([2, 'taxi'], [14, 'metro']))).toEqual({
      ok: false,
      error: { type: 'DoubleMoveUnavailable', reason: 'round-limit' },
    })
    expect(game.decide(fugitiveAtOne(23), doubleMove([2, 'taxi'], [14, 'metro'])).ok).toBe(true)
  })

  it('cada uma das duas jogadas precisa ser legal', () => {
    expect(game.decide(fugitiveAtOne(), doubleMove([8, 'taxi'], [14, 'metro']))).toEqual({
      ok: false,
      error: { type: 'IllegalMove', reason: 'no-connection' },
    })
    expect(game.decide(fugitiveAtOne(), doubleMove([2, 'taxi'], [15, 'metro']))).toEqual({
      ok: false,
      error: { type: 'IllegalMove', reason: 'no-connection' },
    })
  })

  it('a segunda jogada já considera o bilhete gasto na primeira', () => {
    const oneTaxi = aGame()
      .withFugitiveAt(1)
      .withDetectivesAt(9, 16)
      .withFugitiveTickets({ taxi: 1 })
      .build()

    expect(game.decide(oneTaxi, doubleMove([2, 'taxi'], [3, 'taxi']))).toEqual({
      ok: false,
      error: { type: 'IllegalMove', reason: 'no-ticket' },
    })
  })

  it('só pode ser usado na vez do fugitivo', () => {
    const detectivesTurn = aGame()
      .withFugitiveAt(1)
      .withDetectivesAt(9, 16)
      .onDetectivesTurn()
      .build()

    expect(game.decide(detectivesTurn, doubleMove([2, 'taxi'], [14, 'metro']))).toEqual({
      ok: false,
      error: { type: 'NotYourTurn' },
    })
  })
})
