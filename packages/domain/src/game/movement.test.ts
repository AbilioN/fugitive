import { describe, expect, it } from 'vitest'
import { aGame } from '../testing/game-builder'
import { asActive, moveFugitive, play } from '../testing/play'
import { tinyCity } from '../testing/tiny-city'
import { ticketCount } from '../tickets/ticket-wallet'
import { gameDecider } from './game'

const game = gameDecider(tinyCity())

// No tiny-city, a estação 1 liga por táxi a 2 e 7, e por ônibus a 3.
const fugitiveAtOne = () => aGame().withFugitiveAt(1).withDetectivesAt(9, 16).build()

describe('Movimento do fugitivo (regras §4 e §5)', () => {
  it('percorre exatamente uma conexão e gasta um bilhete do transporte usado', () => {
    const { state, events } = play(game, fugitiveAtOne(), moveFugitive(2, 'taxi'))
    const after = asActive(state)

    expect(events[0]).toEqual({ type: 'FugitiveMoved', round: 1, ticket: 'taxi', to: 2 })
    expect(after.fugitive.station).toBe(2)
    expect(ticketCount(after.fugitive.wallet, 'taxi')).toBe(3)
  })

  it('os bilhetes gastos pelo fugitivo saem do jogo', () => {
    const after = asActive(play(game, fugitiveAtOne(), moveFugitive(3, 'bus')).state)

    expect(after.discarded).toEqual({ taxi: 0, bus: 1, metro: 0, black: 0 })
  })

  it('o diário registra o tipo de bilhete da rodada, mas não o destino', () => {
    const after = asActive(play(game, fugitiveAtOne(), moveFugitive(2, 'taxi')).state)

    expect(after.log).toEqual([{ round: 1, ticket: 'taxi' }])
  })

  it('depois do fugitivo, a vez passa para os detetives, começando pelo primeiro', () => {
    const after = asActive(play(game, fugitiveAtOne(), moveFugitive(2, 'taxi')).state)

    expect(after.turn).toEqual({ actor: 'detectives', index: 0, moved: 0 })
  })

  it('rejeita movimento ilegal informando o motivo', () => {
    expect(game.decide(fugitiveAtOne(), moveFugitive(8, 'taxi'))).toEqual({
      ok: false,
      error: { type: 'IllegalMove', reason: 'no-connection' },
    })
  })

  it('o fugitivo não joga na vez dos detetives', () => {
    const detectivesTurn = aGame()
      .withFugitiveAt(1)
      .withDetectivesAt(9, 16)
      .onDetectivesTurn()
      .build()

    expect(game.decide(detectivesTurn, moveFugitive(2, 'taxi'))).toEqual({
      ok: false,
      error: { type: 'NotYourTurn' },
    })
  })

  it('não há jogadas antes de a partida começar', () => {
    expect(game.decide(game.initialState, moveFugitive(2, 'taxi'))).toEqual({
      ok: false,
      error: { type: 'GameNotStarted' },
    })
  })
})
