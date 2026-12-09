import { describe, expect, it } from 'vitest'
import { aGame } from '../testing/game-builder'
import { asActive, moveDetective, moveFugitive, play } from '../testing/play'
import { tinyCity } from '../testing/tiny-city'
import { ticketCount } from '../tickets/ticket-wallet'
import { gameDecider } from './game'

const game = gameDecider(tinyCity())

// No tiny-city, a balsa (transporte especial, bilhete preto) liga 6 a 20.
describe('Bilhete preto (regras §6)', () => {
  it('substitui o bilhete de qualquer transporte, e o diário mostra só "preto"', () => {
    const state = aGame().withFugitiveAt(1).withDetectivesAt(9, 16).build()

    const after = asActive(play(game, state, moveFugitive(3, 'black')).state)

    expect(after.fugitive.station).toBe(3)
    expect(after.log).toEqual([{ round: 1, ticket: 'black' }])
  })

  it('é o único bilhete que permite usar o transporte especial', () => {
    const state = aGame().withFugitiveAt(6).withDetectivesAt(9, 16).build()

    expect(game.decide(state, moveFugitive(20, 'taxi'))).toEqual({
      ok: false,
      error: { type: 'IllegalMove', reason: 'wrong-ticket' },
    })
    expect(asActive(play(game, state, moveFugitive(20, 'black')).state).fugitive.station).toBe(20)
  })

  it('o bilhete preto usado sai do jogo', () => {
    const state = aGame().withFugitiveAt(6).withDetectivesAt(9, 16).build()

    const after = asActive(play(game, state, moveFugitive(20, 'black')).state)

    expect(ticketCount(after.fugitive.wallet, 'black')).toBe(1)
    expect(after.discarded.black).toBe(1)
  })

  it('detetives não usam bilhete preto nem o transporte especial', () => {
    const state = aGame().withFugitiveAt(1).withDetectivesAt(6, 16).onDetectivesTurn().build()

    expect(game.decide(state, moveDetective('d1', 20, 'taxi'))).toEqual({
      ok: false,
      error: { type: 'IllegalMove', reason: 'wrong-ticket' },
    })
    expect(game.decide(state, moveDetective('d1', 5, 'black'))).toEqual({
      ok: false,
      error: { type: 'IllegalMove', reason: 'wrong-ticket' },
    })
  })
})
