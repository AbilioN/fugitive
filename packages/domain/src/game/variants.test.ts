import { describe, expect, it } from 'vitest'
import { BASE_RULES, type GameRules } from '../rules/game-rules'
import { stationId as s } from '../shared/station-id'
import { aGame } from '../testing/game-builder'
import { asActive, asFinished, moveDetective, moveFugitive, play } from '../testing/play'
import { tinyCity } from '../testing/tiny-city'
import { createWallet, ticketCount, unlimitedWallet } from '../tickets/ticket-wallet'
import type { StartGame } from './commands'
import { gameDecider, replay } from './game'
import { validateMove } from './legal-moves'

const graph = tinyCity()
const game = gameDecider(graph)
const POLICE_MODE: GameRules = { ...BASE_RULES, maxPolice: 2 }

const startWithPolice = (rules: GameRules): StartGame => ({
  type: 'StartGame',
  rules,
  fugitive: s(1),
  detectives: [
    { id: 'd1', kind: 'detective', station: s(9) },
    { id: 'p1', kind: 'police', station: s(16) },
    { id: 'd2', kind: 'detective', station: s(18) },
    { id: 'p2', kind: 'police', station: s(21) },
  ],
})

describe('Variantes configuráveis (regras §10)', () => {
  it('o número de rodadas e as aparições vêm das regras da partida', () => {
    const short = aGame()
      .withFugitiveAt(1)
      .withDetectivesAt(9, 16)
      .withRules({ maxRounds: 5, revealRounds: [2, 5] })
      .atRound(5)
      .build()

    const { state, events } = play(
      game,
      short,
      moveFugitive(2, 'taxi'),
      moveDetective('d1', 10, 'taxi'),
      moveDetective('d2', 17, 'taxi'),
    )

    expect(events).toContainEqual({ type: 'FugitiveRevealed', round: 5, station: 2 })
    expect(asFinished(state).reason).toBe('fugitive-escaped')
  })

  it('a quantidade inicial de bilhetes vem das regras da partida', () => {
    const rules: GameRules = {
      ...BASE_RULES,
      detectiveTickets: { taxi: 5, bus: 1, metro: 0 },
      fugitiveTickets: { taxi: 2, bus: 2, metro: 2 },
      blackTickets: 1,
      doubleMoves: 0,
    }
    const decision = game.decide(game.initialState, {
      ...startWithPolice(rules),
      detectives: [
        { id: 'd1', kind: 'detective', station: s(9) },
        { id: 'd2', kind: 'detective', station: s(16) },
      ],
    })
    const state = asActive(replay(decision.ok ? decision.value : []))

    expect(state.detectives[0]?.wallet).toEqual(createWallet({ taxi: 5, bus: 1 }))
    expect(state.fugitive.wallet).toEqual(createWallet({ taxi: 2, bus: 2, metro: 2, black: 1 }))
    expect(state.fugitive.doubleMoves).toBe(0)
  })

  describe('modo policial', () => {
    it('policiais só entram quando a variante permite', () => {
      expect(game.decide(game.initialState, startWithPolice(BASE_RULES))).toEqual({
        ok: false,
        error: { type: 'InvalidSetup', problem: 'police-count' },
      })
      expect(game.decide(game.initialState, startWithPolice(POLICE_MODE)).ok).toBe(true)
    })

    it('policiais têm bilhetes ilimitados e não contam para os bilhetes pretos', () => {
      const decision = game.decide(game.initialState, startWithPolice(POLICE_MODE))
      const state = asActive(replay(decision.ok ? decision.value : []))

      expect(state.detectives.find((piece) => piece.id === 'p1')?.wallet).toEqual(unlimitedWallet())
      expect(ticketCount(state.fugitive.wallet, 'black')).toBe(2)
    })

    it('policiais jogam na ordem fixa, junto com os detetives', () => {
      const state = aGame().withFugitiveAt(1).withDetectivesAt(9).withPoliceAt(16).build()
      const { state: afterFugitive } = play(game, state, moveFugitive(2, 'taxi'))

      expect(game.decide(afterFugitive, moveDetective('p1', 17, 'taxi'))).toEqual({
        ok: false,
        error: { type: 'NotYourTurn' },
      })
      const { events } = play(
        game,
        afterFugitive,
        moveDetective('d1', 10, 'taxi'),
        moveDetective('p1', 17, 'taxi'),
      )
      expect(events.at(-1)).toEqual({ type: 'RoundAdvanced', round: 2 })
    })

    it('os bilhetes gastos por policiais não vão para o fugitivo e não acabam', () => {
      const state = aGame().withFugitiveAt(1).withPoliceAt(9).withDetectivesAt(16).build()

      const { state: after } = play(
        game,
        state,
        moveFugitive(2, 'taxi'),
        moveDetective('p1', 15, 'bus'),
      )
      const active = asActive(after)

      expect(ticketCount(active.fugitive.wallet, 'bus')).toBe(3)
      expect(active.detectives[0]?.wallet).toEqual(unlimitedWallet())
    })

    it('policial captura o fugitivo como um detetive', () => {
      const state = aGame().withFugitiveAt(1).withPoliceAt(8).withDetectivesAt(16).build()

      const { state: after } = play(
        game,
        state,
        moveFugitive(2, 'taxi'),
        moveDetective('p1', 2, 'taxi'),
      )

      expect(asFinished(after)).toMatchObject({ winner: 'detectives', reason: 'captured' })
    })

    it('policial bloqueia estações: o fugitivo e os detetives não param onde ele está', () => {
      const state = aGame().withFugitiveAt(1).withDetectivesAt(8).withPoliceAt(2).build()
      const detectivesTurn = aGame()
        .withFugitiveAt(1)
        .withDetectivesAt(8)
        .withPoliceAt(2)
        .onDetectivesTurn()
        .build()

      expect(
        validateMove(graph, state, { role: 'fugitive' }, { to: s(2), ticket: 'taxi' }),
      ).toEqual({
        ok: false,
        error: { type: 'IllegalMove', reason: 'station-occupied' },
      })
      expect(game.decide(detectivesTurn, moveDetective('d1', 2, 'taxi'))).toEqual({
        ok: false,
        error: { type: 'IllegalMove', reason: 'station-occupied' },
      })
    })
  })
})
