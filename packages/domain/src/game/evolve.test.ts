import { describe, expect, it } from 'vitest'
import { stationId as s } from '../shared/station-id'
import { aGame } from '../testing/game-builder'
import { evolve, initialState, replay } from './game'

describe('evolve (aplicação de fatos, ADR-0003)', () => {
  it('a partida começa sem estado de jogo até o GameStarted', () => {
    expect(replay([])).toEqual({ status: 'not-started' })
  })

  it('ignora fatos de jogada que chegam antes do início (fluxo inválido)', () => {
    expect(evolve(initialState, { type: 'RoundAdvanced', round: 2 })).toBe(initialState)
  })

  it('não valida: um fato de detetive fora da fase dos detetives não mexe na vez', () => {
    const fugitiveTurn = aGame().withFugitiveAt(1).withDetectivesAt(9, 16).build()

    const after = evolve(fugitiveTurn, {
      type: 'DetectiveMoved',
      detectiveId: 'd1',
      ticket: 'taxi',
      from: s(9),
      to: s(10),
    })

    expect(after.status === 'in-progress' && after.turn).toEqual({ actor: 'fugitive' })
  })
})
