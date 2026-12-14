import { describe, expect, it } from 'vitest'
import { BASE_RULES } from '../rules/game-rules'
import { stationId } from '../shared/station-id'
import type { GameEvent } from './events'
import { toPublicEvent } from './public-events'

describe('Eventos públicos: o que os detetives sabem da partida', () => {
  it('o início público não tem a estação do fugitivo', () => {
    const started: GameEvent = {
      type: 'GameStarted',
      mapId: 'tiny-city',
      rules: BASE_RULES,
      fugitiveStation: stationId(13),
      detectives: [{ id: 'd1', kind: 'detective', station: stationId(1) }],
    }

    expect(toPublicEvent(started)).toEqual({
      type: 'GameStarted',
      mapId: 'tiny-city',
      rules: BASE_RULES,
      detectives: [{ id: 'd1', kind: 'detective', station: 1 }],
    })
  })

  it('o lance público do fugitivo tem só a rodada e o bilhete', () => {
    const moved: GameEvent = { type: 'FugitiveMoved', round: 2, ticket: 'bus', to: stationId(7) }

    expect(toPublicEvent(moved)).toEqual({ type: 'FugitiveMoved', round: 2, ticket: 'bus' })
  })

  it('os demais eventos já são públicos e passam iguais', () => {
    const events: GameEvent[] = [
      { type: 'FugitiveRevealed', round: 3, station: stationId(7) },
      { type: 'DoubleMoveUsed', round: 4 },
      {
        type: 'DetectiveMoved',
        detectiveId: 'd1',
        ticket: 'taxi',
        from: stationId(1),
        to: stationId(2),
      },
      { type: 'DetectiveSkipped', detectiveId: 'd2', round: 4 },
      { type: 'RoundAdvanced', round: 5 },
      { type: 'GameEnded', winner: 'fugitive', reason: 'fugitive-escaped' },
    ]

    expect(events.map(toPublicEvent)).toEqual(events)
  })
})
