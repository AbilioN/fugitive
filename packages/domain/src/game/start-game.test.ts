import { describe, expect, it } from 'vitest'
import { BASE_RULES } from '../rules/game-rules'
import { stationId as s } from '../shared/station-id'
import { tinyCity } from '../testing/tiny-city'
import { createWallet } from '../tickets/ticket-wallet'
import type { StartGame } from './commands'
import { gameDecider, replay } from './game'

const game = gameDecider(tinyCity())

const start = (changes: Partial<StartGame> = {}): StartGame => ({
  type: 'StartGame',
  rules: BASE_RULES,
  fugitive: s(1),
  detectives: [
    { id: 'd1', kind: 'detective', station: s(3) },
    { id: 'd2', kind: 'detective', station: s(5) },
    { id: 'd3', kind: 'detective', station: s(7) },
  ],
  ...changes,
})

function startedState(command = start()) {
  const result = game.decide(game.initialState, command)
  if (!result.ok) throw new Error(JSON.stringify(result.error))
  return replay(result.value)
}

describe('Preparação da partida (regras §3)', () => {
  it('registra o início com o mapa, as regras e as posições sorteadas', () => {
    expect(game.decide(game.initialState, start())).toEqual({
      ok: true,
      value: [
        {
          type: 'GameStarted',
          mapId: 'tiny-city',
          rules: BASE_RULES,
          fugitiveStation: 1,
          detectives: [
            { id: 'd1', kind: 'detective', station: 3 },
            { id: 'd2', kind: 'detective', station: 5 },
            { id: 'd3', kind: 'detective', station: 7 },
          ],
        },
      ],
    })
  })

  it('cada detetive começa com 10 bilhetes de táxi, 8 de ônibus e 4 de metrô', () => {
    const state = startedState()
    if (state.status !== 'in-progress') throw new Error('partida não começou')

    for (const detective of state.detectives) {
      expect(detective.wallet).toEqual(createWallet({ taxi: 10, bus: 8, metro: 4 }))
    }
  })

  it('o fugitivo começa com 4/3/3, um bilhete preto por detetive e 2 movimentos duplos', () => {
    const state = startedState()
    if (state.status !== 'in-progress') throw new Error('partida não começou')

    expect(state.fugitive.wallet).toEqual(createWallet({ taxi: 4, bus: 3, metro: 3, black: 3 }))
    expect(state.fugitive.doubleMoves).toBe(2)
  })

  it('cada peça começa na estação sorteada para ela', () => {
    const state = startedState()
    if (state.status !== 'in-progress') throw new Error('partida não começou')

    expect(state.fugitive.station).toBe(1)
    expect(state.detectives.map((detective) => detective.station)).toEqual([3, 5, 7])
  })

  it('a partida começa na rodada 1, com o diário vazio e a vez do fugitivo', () => {
    const state = startedState()
    if (state.status !== 'in-progress') throw new Error('partida não começou')

    expect(state.round).toBe(1)
    expect(state.log).toEqual([])
    expect(state.lastRevealed).toBeNull()
    expect(state.turn).toEqual({ actor: 'fugitive' })
  })

  it('rejeita duas peças na mesma estação inicial', () => {
    const command = start({ fugitive: s(3) })

    expect(game.decide(game.initialState, command)).toEqual({
      ok: false,
      error: { type: 'InvalidSetup', problem: 'duplicate-station' },
    })
  })

  it('rejeita posição inicial fora das estações de início do mapa', () => {
    const command = start({ fugitive: s(24) })

    expect(game.decide(game.initialState, command)).toEqual({
      ok: false,
      error: { type: 'InvalidSetup', problem: 'not-a-start-station' },
    })
  })

  it('exige de 2 a 5 detetives', () => {
    const one = start({ detectives: [{ id: 'd1', kind: 'detective', station: s(3) }] })
    const six = start({
      detectives: [3, 4, 5, 7, 8, 9].map((n, i) => ({
        id: `d${String(i)}`,
        kind: 'detective' as const,
        station: s(n),
      })),
    })

    for (const command of [one, six]) {
      expect(game.decide(game.initialState, command)).toEqual({
        ok: false,
        error: { type: 'InvalidSetup', problem: 'detective-count' },
      })
    }
  })

  it('rejeita detetives com o mesmo identificador', () => {
    const command = start({
      detectives: [
        { id: 'd1', kind: 'detective', station: s(3) },
        { id: 'd1', kind: 'detective', station: s(5) },
      ],
    })

    expect(game.decide(game.initialState, command)).toEqual({
      ok: false,
      error: { type: 'InvalidSetup', problem: 'duplicate-id' },
    })
  })

  it('rejeita regras inválidas', () => {
    const command = start({ rules: { ...BASE_RULES, maxRounds: 0 } })

    expect(game.decide(game.initialState, command)).toEqual({
      ok: false,
      error: { type: 'InvalidRules', problem: 'max-rounds' },
    })
  })

  it('não permite iniciar uma partida que já começou', () => {
    expect(game.decide(startedState(), start())).toEqual({
      ok: false,
      error: { type: 'GameAlreadyStarted' },
    })
  })
})
