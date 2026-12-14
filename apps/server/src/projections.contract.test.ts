import { projectEvents, projectGame } from '@foragido/application'
import {
  DetectiveEventSchema,
  DetectiveViewSchema,
  FugitiveEventSchema,
  FugitiveViewSchema,
} from '@foragido/contracts'
import {
  BASE_RULES,
  drawStartStations,
  evolve,
  gameDecider,
  initialState,
  legalMoves,
  type Assignment,
  type GameCommand,
  type GameEvent,
  type GameState,
  type Move,
} from '@foragido/domain'
import { seededRandom, tinyCity } from '@foragido/domain/testing'
import { describe, expect, it } from 'vitest'

// As visões da aplicação e os schemas do contrato são escritos à parte (o contrato só depende
// do zod). Este teste joga partidas aleatórias inteiras e confere que toda projeção, em todo
// momento, passa no schema do papel: um campo novo numa visão sem o contrato correspondente
// (ou o contrário) quebra aqui, antes de chegar ao cliente.

const graph = tinyCity()
const game = gameDecider(graph)
const PIECES = ['detective-1', 'detective-2', 'detective-3', 'police-1'] as const
const assignment: Assignment = {
  fugitive: 'fugitivo',
  pieces: PIECES.map((pieceId) => ({
    pieceId,
    kind: pieceId.startsWith('police') ? 'police' : 'detective',
    controller: 'detetive',
  })),
}

function randomGame(seed: number): GameEvent[] {
  const random = seededRandom(seed)
  const pick = <T>(items: readonly T[]): T | undefined => items[Math.floor(random() * items.length)]
  const drawn = drawStartStations(graph.startStations, 1 + PIECES.length, random)
  if (!drawn.ok) throw new Error('o tiny-city tem estações de início suficientes')
  const [fugitive, ...others] = drawn.value
  if (fugitive === undefined) throw new Error('sorteio vazio')

  const events: GameEvent[] = []
  let state: GameState = initialState
  const apply = (command: GameCommand): boolean => {
    const decision = game.decide(state, command)
    if (!decision.ok) return false
    events.push(...decision.value)
    state = decision.value.reduce(evolve, state)
    return true
  }
  apply({
    type: 'StartGame',
    rules: { ...BASE_RULES, maxPolice: 1 },
    fugitive,
    detectives: assignment.pieces.map((piece, index) => ({
      id: piece.pieceId,
      kind: piece.kind,
      station: others[index] ?? fugitive,
    })),
  })

  for (let step = 0; step < 300 && state.status === 'in-progress'; step++) {
    const { turn } = state
    if (turn.actor === 'fugitive') {
      const first = pick(legalMoves(graph, state, { role: 'fugitive' })) as Move
      const route = pick(graph.routesFrom(first.to))
      const second: Move | undefined = route && { to: route.to, ticket: route.ticket }
      const triedDouble =
        random() < 0.15 &&
        second !== undefined &&
        apply({ type: 'DoubleMoveFugitive', first, second })
      if (!triedDouble) apply({ type: 'MoveFugitive', move: first })
    } else {
      const piece = state.detectives[turn.index]
      if (!piece) break
      const move = pick(legalMoves(graph, state, { role: 'detective', id: piece.id })) as Move
      apply({ type: 'MoveDetective', detectiveId: piece.id, move })
    }
  }
  return events
}

describe('Projeções × contrato', () => {
  it('em partidas aleatórias, toda visão e todo evento de cada papel passam no contrato', () => {
    let checked = 0
    let ended = 0
    let doubles = 0
    for (let seed = 1; seed <= 40; seed++) {
      const events = randomGame(seed)
      if (events.some((event) => event.type === 'GameEnded')) ended++
      if (events.some((event) => event.type === 'DoubleMoveUsed')) doubles++
      for (let length = 1; length <= events.length; length++) {
        const prefix = events.slice(0, length)
        const asFugitive = projectGame({
          gameId: 'g',
          events: prefix,
          assignment,
          playerId: 'fugitivo',
        })
        const asDetective = projectGame({
          gameId: 'g',
          events: prefix,
          assignment,
          playerId: 'detetive',
        })
        expect(FugitiveViewSchema.safeParse(asFugitive).error).toBeUndefined()
        expect(DetectiveViewSchema.safeParse(asDetective).error).toBeUndefined()
        checked++
      }
      for (const event of projectEvents(events, 'fugitive')) {
        expect(FugitiveEventSchema.safeParse(event).error).toBeUndefined()
      }
      for (const event of projectEvents(events, 'detective')) {
        expect(DetectiveEventSchema.safeParse(event).error).toBeUndefined()
      }
    }
    // As partidas cobrem o que interessa: fim de jogo e movimento duplo.
    expect(checked).toBeGreaterThan(1_000)
    expect(ended).toBeGreaterThan(0)
    expect(doubles).toBeGreaterThan(0)
  })
})
