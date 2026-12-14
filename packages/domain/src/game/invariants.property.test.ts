import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { BASE_RULES, type GameRules } from '../rules/game-rules'
import { seededRandom } from '../testing/random'
import { tinyCity } from '../testing/tiny-city'
import { TICKET_TYPES } from '../tickets/ticket'
import { walletTotal } from '../tickets/ticket-wallet'
import type { GameCommand } from './commands'
import type { GameEvent } from './events'
import { evolve, gameDecider, replay } from './game'
import { legalMoves } from './legal-moves'
import type { Move } from './move'
import { possibleLocations } from './possible-locations'
import { toPublicEvent } from './public-events'
import { drawStartStations } from './setup'
import type { ActiveGame, GameState } from './state'

const graph = tinyCity()
const game = gameDecider(graph)
const RULES: GameRules = { ...BASE_RULES, maxPolice: 2 }

interface Playout {
  readonly snapshots: GameState[]
  readonly events: GameEvent[]
  /** Quantos eventos havia depois de cada comando aceito (um por snapshot). */
  readonly boundaries: number[]
  readonly rejected: { command: GameCommand; error: unknown }[]
}

/** Joga uma partida escolhendo, a cada vez, um lance legal guiado por `choices`. */
function playRandomGame(
  seed: number,
  detectives: number,
  police: number,
  choices: number[],
): Playout {
  const pieces = 1 + detectives + police
  const drawn = drawStartStations(graph.startStations, pieces, seededRandom(seed))
  if (!drawn.ok) throw new Error('tiny-city tem estações de início suficientes')
  const [fugitive, ...others] = drawn.value
  if (fugitive === undefined) throw new Error('sorteio vazio')
  const start: GameCommand = {
    type: 'StartGame',
    rules: RULES,
    fugitive,
    detectives: others.map((station, i) => ({
      id: `${i < detectives ? 'd' : 'p'}${String(i)}`,
      kind: i < detectives ? 'detective' : 'police',
      station,
    })),
  }

  const playout: Playout = { snapshots: [], events: [], boundaries: [], rejected: [] }
  let state: GameState = game.initialState
  const apply = (command: GameCommand) => {
    const decision = game.decide(state, command)
    if (!decision.ok) {
      playout.rejected.push({ command, error: decision.error })
      return false
    }
    playout.events.push(...decision.value)
    state = decision.value.reduce(evolve, state)
    playout.snapshots.push(state)
    playout.boundaries.push(playout.events.length)
    return true
  }

  apply(start)
  for (const choice of choices) {
    if (state.status !== 'in-progress') break
    if (!apply(nextCommand(state, choice))) break
  }
  return playout
}

function nextCommand(state: ActiveGame, choice: number): GameCommand {
  const pick = (moves: Move[]) => moves[choice % moves.length] as Move
  const { turn } = state
  if (turn.actor === 'detectives') {
    const detective = state.detectives[turn.index]
    if (!detective) throw new Error('settle deveria ter encerrado a fase dos detetives')
    const moves = legalMoves(graph, state, { role: 'detective', id: detective.id })
    return { type: 'MoveDetective', detectiveId: detective.id, move: pick(moves) }
  }
  const first = pick(legalMoves(graph, state, { role: 'fugitive' }))
  const wantsDouble = choice % 7 === 0 && state.fugitive.doubleMoves > 0
  if (wantsDouble && state.round < state.rules.maxRounds) {
    const midway = evolve(state, { type: 'FugitiveMoved', round: state.round, ...first })
    if (midway.status === 'in-progress') {
      const seconds = legalMoves(graph, midway, { role: 'fugitive' })
      if (seconds.length > 0) return { type: 'DoubleMoveFugitive', first, second: pick(seconds) }
    }
  }
  return { type: 'MoveFugitive', move: first }
}

/** Bilhetes "em jogo": detetives (policiais têm infinitos e não entram), fugitivo e descartados. */
function ticketsInPlay(state: Exclude<GameState, { status: 'not-started' }>): number {
  const detectives = state.detectives
    .filter((detective) => detective.kind === 'detective')
    .reduce((sum, detective) => sum + walletTotal(detective.wallet), 0)
  const discarded = TICKET_TYPES.reduce((sum, ticket) => sum + state.discarded[ticket], 0)
  return detectives + walletTotal(state.fugitive.wallet) + discarded
}

const arbitraryGame = fc.record({
  seed: fc.integer(),
  detectives: fc.integer({ min: 2, max: 5 }),
  police: fc.integer({ min: 0, max: 2 }),
  choices: fc.array(fc.nat(), { maxLength: 250 }),
})

describe('Invariantes (property-based)', () => {
  it('todo lance oferecido por legalMoves é aceito pelo decide', () => {
    fc.assert(
      fc.property(arbitraryGame, ({ seed, detectives, police, choices }) => {
        expect(playRandomGame(seed, detectives, police, choices).rejected).toEqual([])
      }),
    )
  })

  it('o total de bilhetes se conserva entre detetives, fugitivo e descartados', () => {
    fc.assert(
      fc.property(arbitraryGame, ({ seed, detectives, police, choices }) => {
        const [first, ...rest] = playRandomGame(seed, detectives, police, choices).snapshots
        if (!first || first.status === 'not-started') return
        const total = ticketsInPlay(first)
        for (const state of rest) {
          if (state.status !== 'not-started') expect(ticketsInPlay(state)).toBe(total)
        }
      }),
    )
  })

  it('o fugitivo nunca termina numa estação de detetive enquanto a partida segue', () => {
    fc.assert(
      fc.property(arbitraryGame, ({ seed, detectives, police, choices }) => {
        for (const state of playRandomGame(seed, detectives, police, choices).snapshots) {
          if (state.status !== 'in-progress') continue
          const occupied = state.detectives.map((detective) => detective.station)
          expect(occupied).not.toContain(state.fugitive.station)
        }
      }),
    )
  })

  it('o diário tem uma entrada por rodada jogada e nunca passa do limite de rodadas', () => {
    fc.assert(
      fc.property(arbitraryGame, ({ seed, detectives, police, choices }) => {
        for (const state of playRandomGame(seed, detectives, police, choices).snapshots) {
          if (state.status === 'not-started') continue
          expect(state.log.map((entry) => entry.round)).toEqual(state.log.map((_, i) => i + 1))
          expect(state.round).toBeLessThanOrEqual(state.rules.maxRounds)
        }
      }),
    )
  })

  it('jogando até o fim, toda partida termina com um vencedor', () => {
    fc.assert(
      fc.property(
        fc.integer(),
        fc.integer({ min: 2, max: 5 }),
        fc.array(fc.nat(), { minLength: 400, maxLength: 400 }),
        (seed, detectives, choices) => {
          const { snapshots } = playRandomGame(seed, detectives, 0, choices)
          const last = snapshots.at(-1)
          expect(last?.status).toBe('ended')
        },
      ),
      { numRuns: 50 },
    )
  })

  it('a posição real do fugitivo está sempre entre as posições possíveis', () => {
    fc.assert(
      fc.property(arbitraryGame, ({ seed, detectives, police, choices }) => {
        // Conferido depois de cada comando: os eventos de uma decisão saem juntos (a captura e o
        // fim da partida, por exemplo), e ninguém vê o estado no meio deles.
        const { events, snapshots, boundaries } = playRandomGame(seed, detectives, police, choices)
        snapshots.forEach((state, i) => {
          if (state.status === 'not-started') return
          const known = events.slice(0, boundaries[i]).map(toPublicEvent)
          expect(possibleLocations(graph, known)).toContain(state.fugitive.station)
        })
      }),
    )
  })

  it('replay dos eventos reconstrói exatamente o estado da partida', () => {
    fc.assert(
      fc.property(arbitraryGame, ({ seed, detectives, police, choices }) => {
        const { snapshots, events } = playRandomGame(seed, detectives, police, choices)
        expect(replay(events)).toEqual(snapshots.at(-1))
      }),
    )
  })
})
