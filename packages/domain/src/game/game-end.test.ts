import { describe, expect, it } from 'vitest'
import { BASE_RULES } from '../rules/game-rules'
import { stationId as s } from '../shared/station-id'
import { aGame } from '../testing/game-builder'
import { aGraph } from '../testing/graph-builder'
import { asFinished, doubleMove, moveDetective, moveFugitive, play } from '../testing/play'
import { tinyCity } from '../testing/tiny-city'
import { gameDecider } from './game'

const game = gameDecider(tinyCity())

describe('Fim de jogo (regras §9)', () => {
  describe('os detetives vencem', () => {
    it('quando um detetive chega à estação do fugitivo (captura imediata)', () => {
      // Fugitivo 1 → 2; d1 em 8 tem táxi até 2.
      const state = aGame().withFugitiveAt(1).withDetectivesAt(8, 16).build()

      const { state: after, events } = play(
        game,
        state,
        moveFugitive(2, 'taxi'),
        moveDetective('d1', 2, 'taxi'),
      )

      expect(events.slice(-2)).toEqual([
        { type: 'DetectiveMoved', detectiveId: 'd1', ticket: 'taxi', from: 8, to: 2 },
        { type: 'GameEnded', winner: 'detectives', reason: 'captured' },
      ])
      expect(asFinished(after)).toMatchObject({ winner: 'detectives', reason: 'captured' })
    })

    it('quando o fugitivo não tem nenhum movimento válido na sua vez', () => {
      // Linha 1 — 2 — 3 — 4 — 5. O fugitivo foge para o beco 1 e d1 fecha a saída em 2.
      const line = gameDecider(
        aGraph().withTaxi(1, 2).withTaxi(2, 3).withTaxi(3, 4).withTaxi(4, 5).build(),
      )
      const state = aGame().withFugitiveAt(2).withDetectivesAt(3, 5).build()

      const { state: after, events } = play(
        line,
        state,
        moveFugitive(1, 'taxi'),
        moveDetective('d1', 2, 'taxi'),
        moveDetective('d2', 4, 'taxi'),
      )

      expect(events.slice(-2)).toEqual([
        { type: 'RoundAdvanced', round: 2 },
        { type: 'GameEnded', winner: 'detectives', reason: 'fugitive-trapped' },
      ])
      expect(asFinished(after).winner).toBe('detectives')
    })

    it('mesmo logo no início, se o fugitivo já começa cercado', () => {
      const trap = gameDecider(aGraph().withTaxi(1, 2).withTaxi(3, 4).build())

      const result = trap.decide(trap.initialState, {
        type: 'StartGame',
        rules: BASE_RULES,
        fugitive: s(1),
        detectives: [
          { id: 'd1', kind: 'detective', station: s(2) },
          { id: 'd2', kind: 'detective', station: s(3) },
        ],
      })

      expect(result.ok && result.value.at(-1)).toEqual({
        type: 'GameEnded',
        winner: 'detectives',
        reason: 'fugitive-trapped',
      })
    })
  })

  describe('o fugitivo vence', () => {
    it('quando termina a última rodada sem ser capturado', () => {
      const lastRound = aGame().withFugitiveAt(1).withDetectivesAt(9, 16).atRound(24).build()

      const { state, events } = play(
        game,
        lastRound,
        moveFugitive(2, 'taxi'),
        moveDetective('d1', 10, 'taxi'),
        moveDetective('d2', 17, 'taxi'),
      )

      expect(events.at(-1)).toEqual({
        type: 'GameEnded',
        winner: 'fugitive',
        reason: 'fugitive-escaped',
      })
      expect(asFinished(state).winner).toBe('fugitive')
    })

    it('também quando o movimento duplo preenche as duas últimas rodadas', () => {
      const penultimate = aGame().withFugitiveAt(1).withDetectivesAt(9, 16).atRound(23).build()

      const { events } = play(
        game,
        penultimate,
        doubleMove([2, 'taxi'], [14, 'metro']),
        moveDetective('d1', 10, 'taxi'),
        moveDetective('d2', 17, 'taxi'),
      )

      expect(events.at(-1)).toEqual({
        type: 'GameEnded',
        winner: 'fugitive',
        reason: 'fugitive-escaped',
      })
    })

    it('quando nenhum detetive consegue mais se mover', () => {
      const noTickets = aGame()
        .withFugitiveAt(1)
        .withDetectivesAt(9, 16)
        .withDetectiveTickets('d1', {})
        .withDetectiveTickets('d2', {})
        .build()

      const { events } = play(game, noTickets, moveFugitive(2, 'taxi'))

      expect(events.slice(-3)).toEqual([
        { type: 'DetectiveSkipped', detectiveId: 'd1', round: 1 },
        { type: 'DetectiveSkipped', detectiveId: 'd2', round: 1 },
        { type: 'GameEnded', winner: 'fugitive', reason: 'detectives-stuck' },
      ])
    })
  })

  it('depois do fim, nenhuma jogada é aceita', () => {
    const state = aGame().withFugitiveAt(1).withDetectivesAt(8, 16).build()
    const ended = play(game, state, moveFugitive(2, 'taxi'), moveDetective('d1', 2, 'taxi')).state

    for (const command of [
      moveFugitive(3, 'taxi'),
      doubleMove([3, 'taxi'], [4, 'taxi']),
      moveDetective('d2', 17, 'taxi'),
    ]) {
      expect(game.decide(ended, command)).toEqual({ ok: false, error: { type: 'GameOver' } })
    }
  })
})
