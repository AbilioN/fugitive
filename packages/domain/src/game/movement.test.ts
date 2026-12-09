import { describe, expect, it } from 'vitest'
import { aGame } from '../testing/game-builder'
import { aGraph } from '../testing/graph-builder'
import { asActive, moveDetective, moveFugitive, play } from '../testing/play'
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

  it('não há jogadas antes de a partida começar (nem de detetive)', () => {
    expect(game.decide(game.initialState, moveDetective('d1', 10, 'taxi'))).toEqual({
      ok: false,
      error: { type: 'GameNotStarted' },
    })
  })

  it('não há jogadas antes de a partida começar', () => {
    expect(game.decide(game.initialState, moveFugitive(2, 'taxi'))).toEqual({
      ok: false,
      error: { type: 'GameNotStarted' },
    })
  })
})

describe('Movimento dos detetives (regras §5)', () => {
  // Fugitivo em 1 → 2; d1 em 9 e d2 em 16. 9 e 16 têm táxi até 10.
  const afterFugitive = () =>
    play(game, aGame().withFugitiveAt(1).withDetectivesAt(9, 16).build(), moveFugitive(2, 'taxi'))
      .state

  it('o detetive percorre uma conexão e gasta um bilhete do transporte usado', () => {
    const { state, events } = play(game, afterFugitive(), moveDetective('d1', 10, 'taxi'))
    const d1 = asActive(state).detectives[0]

    expect(events[0]).toEqual({
      type: 'DetectiveMoved',
      detectiveId: 'd1',
      ticket: 'taxi',
      from: 9,
      to: 10,
    })
    expect(d1?.station).toBe(10)
    expect(d1 && ticketCount(d1.wallet, 'taxi')).toBe(9)
  })

  it('o bilhete gasto pelo detetive vai para o fugitivo, que passa a poder usá-lo', () => {
    const before = asActive(afterFugitive())
    const after = asActive(play(game, before, moveDetective('d1', 15, 'bus')).state)

    expect(ticketCount(after.fugitive.wallet, 'bus')).toBe(
      ticketCount(before.fugitive.wallet, 'bus') + 1,
    )
  })

  it('o detetive não pode parar numa estação ocupada por outro detetive', () => {
    const { state } = play(game, afterFugitive(), moveDetective('d1', 10, 'taxi'))

    expect(game.decide(state, moveDetective('d2', 10, 'taxi'))).toEqual({
      ok: false,
      error: { type: 'IllegalMove', reason: 'station-occupied' },
    })
  })

  it('o detetive só usa transporte que parte da estação dele', () => {
    expect(game.decide(afterFugitive(), moveDetective('d1', 14, 'metro'))).toEqual({
      ok: false,
      error: { type: 'IllegalMove', reason: 'no-connection' },
    })
  })
})

describe('Detetive sem movimento fica parado (regras §5)', () => {
  // 1 — 2 — 3 — 4 — 5 em linha (táxi) e o fugitivo isolado em 6 — 7.
  const line = aGraph()
    .withTaxi(1, 2)
    .withTaxi(2, 3)
    .withTaxi(3, 4)
    .withTaxi(4, 5)
    .withTaxi(6, 7)
    .build()
  const lineGame = gameDecider(line)

  it('detetive sem bilhetes é pulado automaticamente e a vez passa ao próximo', () => {
    const state = aGame()
      .withFugitiveAt(6)
      .withDetectivesAt(1, 5)
      .withDetectiveTickets('d1', {})
      .build()

    const { state: after, events } = play(lineGame, state, moveFugitive(7, 'taxi'))

    expect(events).toEqual([
      { type: 'FugitiveMoved', round: 1, ticket: 'taxi', to: 7 },
      { type: 'DetectiveSkipped', detectiveId: 'd1', round: 1 },
    ])
    expect(asActive(after).turn).toEqual({ actor: 'detectives', index: 1, moved: 0 })
  })

  it('detetive cercado por outros detetives também fica parado', () => {
    const state = aGame().withFugitiveAt(6).withDetectivesAt(3, 2, 4).build()

    const { events } = play(lineGame, state, moveFugitive(7, 'taxi'))

    expect(events.at(-1)).toEqual({ type: 'DetectiveSkipped', detectiveId: 'd1', round: 1 })
  })

  it('ficar parado não gasta nem transfere bilhetes', () => {
    const state = aGame().withFugitiveAt(6).withDetectivesAt(3, 2, 4).build()

    const after = asActive(play(lineGame, state, moveFugitive(7, 'taxi')).state)

    expect(after.detectives[0]?.wallet).toEqual(state.detectives[0]?.wallet)
    expect(ticketCount(after.fugitive.wallet, 'taxi')).toBe(3)
  })

  it('se o último detetive está parado, a rodada termina logo após o penúltimo jogar', () => {
    const state = aGame()
      .withFugitiveAt(6)
      .withDetectivesAt(1, 5)
      .withDetectiveTickets('d2', {})
      .build()

    const { events } = play(
      lineGame,
      state,
      moveFugitive(7, 'taxi'),
      moveDetective('d1', 2, 'taxi'),
    )

    expect(events.slice(-2)).toEqual([
      { type: 'DetectiveSkipped', detectiveId: 'd2', round: 1 },
      { type: 'RoundAdvanced', round: 2 },
    ])
  })
})
