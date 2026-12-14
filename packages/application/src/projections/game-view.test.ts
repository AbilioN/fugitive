import {
  BASE_RULES,
  gameDecider,
  initialState,
  possibleLocations,
  stationId,
  toPublicEvent,
  type ActiveGame,
  type Assignment,
  type FinishedGame,
  type GameEvent,
  type StartGame,
} from '@foragido/domain'
import { doubleMove, moveDetective, moveFugitive, play, tinyCity } from '@foragido/domain/testing'
import { describe, expect, it } from 'vitest'
import { projectEvents, projectGame, replayOf } from './game-view'

const game = gameDecider(tinyCity())

/** Bia (p2) é o fugitivo; Ana (p1) e Caio (p3) dividem dois detetives e um policial. */
const assignment: Assignment = {
  fugitive: 'p2',
  pieces: [
    { pieceId: 'detective-1', kind: 'detective', controller: 'p1' },
    { pieceId: 'detective-2', kind: 'detective', controller: 'p3' },
    { pieceId: 'police-1', kind: 'police', controller: 'p1' },
  ],
}

const start = (fugitive: number, d1: number, d2: number, police: number): StartGame => ({
  type: 'StartGame',
  rules: { ...BASE_RULES, maxPolice: 1 },
  fugitive: stationId(fugitive),
  detectives: [
    { id: 'detective-1', kind: 'detective', station: stationId(d1) },
    { id: 'detective-2', kind: 'detective', station: stationId(d2) },
    { id: 'police-1', kind: 'police', station: stationId(police) },
  ],
})

/** Rodada 1 completa: o fugitivo vai de 1 para 2 de táxi, e os perseguidores andam de táxi. */
function afterRoundOne() {
  return play(
    game,
    initialState,
    start(1, 9, 12, 18),
    moveFugitive(2, 'taxi'),
    moveDetective('detective-1', 10, 'taxi'),
    moveDetective('detective-2', 11, 'taxi'),
    moveDetective('police-1', 17, 'taxi'),
  ) as { state: ActiveGame; events: GameEvent[] }
}

/** Até a aparição da rodada 3, com o fugitivo revelado na estação 9. */
function afterReveal() {
  const first = afterRoundOne()
  const next = play(
    game,
    first.state,
    moveFugitive(3, 'taxi'),
    moveDetective('detective-1', 4, 'taxi'),
    moveDetective('detective-2', 5, 'taxi'),
    moveDetective('police-1', 16, 'taxi'),
    moveFugitive(9, 'taxi'),
  )
  return { events: [...first.events, ...next.events] }
}

/** O detetive 1 alcança o fugitivo na rodada 1. */
function captured() {
  return play(
    game,
    initialState,
    start(1, 8, 12, 18),
    moveFugitive(2, 'taxi'),
    moveDetective('detective-1', 2, 'taxi'),
  ) as { state: FinishedGame; events: GameEvent[] }
}

const view = (events: GameEvent[], playerId: string, deduction = true) =>
  projectGame({
    gameId: 'game-1',
    events,
    assignment,
    playerId,
    graph: tinyCity(),
    deduction,
    timer: { seconds: 60, leftMs: 42_000 },
  })

describe('Visão do detetive (informação oculta)', () => {
  it('mostra as peças, o diário e a carteira do fugitivo, mas não onde ele está', () => {
    expect(view(afterRoundOne().events, 'p1')).toEqual({
      role: 'detective',
      gameId: 'game-1',
      mapId: 'tiny-city',
      status: 'in-progress',
      round: 2,
      maxRounds: 24,
      revealRounds: [3, 8, 13, 18, 24],
      turn: { actor: 'fugitive' },
      pieces: [
        {
          id: 'detective-1',
          kind: 'detective',
          station: 10,
          tickets: { taxi: 9, bus: 8, metro: 4, black: 0 },
          controller: 'p1',
        },
        {
          id: 'detective-2',
          kind: 'detective',
          station: 11,
          tickets: { taxi: 9, bus: 8, metro: 4, black: 0 },
          controller: 'p3',
        },
        { id: 'police-1', kind: 'police', station: 17, tickets: 'unlimited', controller: 'p1' },
      ],
      log: [{ round: 1, ticket: 'taxi', revealedAt: null }],
      fugitive: {
        tickets: { taxi: 5, bus: 3, metro: 3, black: 2 },
        doubleMoves: 2,
        lastRevealed: null,
        path: null,
      },
      possible: [1, 2, 3, 4, 5, 6, 7, 8, 13, 14, 15, 16, 19, 20, 21, 22, 23, 24],
      replay: null,
      timer: { seconds: 60, leftMs: 42_000 },
      result: null,
      controlledPieces: ['detective-1', 'police-1'],
    })
  })

  it('cada detetive vê quais peças controla', () => {
    expect(view(afterRoundOne().events, 'p3').controlledPieces).toEqual(['detective-2'])
  })

  it('na vez dos detetives, indica a peça que joga agora', () => {
    const { events } = play(game, initialState, start(1, 9, 12, 18), moveFugitive(2, 'taxi'))

    expect(view(events, 'p1').turn).toEqual({ actor: 'detective', pieceId: 'detective-1' })
  })

  it('nas aparições, mostra a estação revelada no diário', () => {
    const detective = view(afterReveal().events, 'p1')

    expect(detective.log.at(-1)).toEqual({ round: 3, ticket: 'taxi', revealedAt: 9 })
    expect(detective.fugitive.lastRevealed).toBe(9)
    expect(detective.fugitive).not.toHaveProperty('station')
  })

  it('quem não é o fugitivo nunca recebe a visão do fugitivo', () => {
    for (const playerId of ['p1', 'p3', 'alguém-de-fora']) {
      expect(view(afterRoundOne().events, playerId).role).toBe('detective')
    }
  })

  it('no fim da partida, todos veem o trajeto real do fugitivo e o resultado', () => {
    const detective = view(captured().events, 'p1')

    expect(detective).toMatchObject({
      status: 'ended',
      turn: null,
      result: { winner: 'detectives', reason: 'captured' },
    })
    expect(detective.fugitive.path).toEqual([
      { round: 0, station: 1 },
      { round: 1, station: 2 },
    ])
  })
})

describe('Visão do fugitivo', () => {
  it('mostra onde ele está e o trajeto desde o início', () => {
    const fugitive = view(afterRoundOne().events, 'p2')

    expect(fugitive.role).toBe('fugitive')
    expect(fugitive.fugitive).toEqual({
      tickets: { taxi: 5, bus: 3, metro: 3, black: 2 },
      doubleMoves: 2,
      lastRevealed: null,
      station: 2,
      path: [
        { round: 0, station: 1 },
        { round: 1, station: 2 },
      ],
    })
    expect(fugitive.controlledPieces).toEqual([])
  })

  it('a visão sobrevive à serialização em JSON (bilhete ilimitado vira "unlimited")', () => {
    for (const playerId of ['p1', 'p2']) {
      const projected = view(afterRoundOne().events, playerId)
      expect(JSON.parse(JSON.stringify(projected))).toEqual(projected)
    }
  })
})

describe('Assistente de dedução', () => {
  it('os dois papéis veem onde o fugitivo pode estar, calculado só com o que é público', () => {
    const { events } = afterRoundOne()
    const expected = possibleLocations(tinyCity(), events.map(toPublicEvent))

    expect(view(events, 'p1').possible).toEqual(expected)
    expect(view(events, 'p2').possible).toEqual(expected)
    expect(expected).toContain(2)
  })

  it('depois de uma aparição, o fugitivo só pode estar na estação revelada', () => {
    expect(view(afterReveal().events, 'p1').possible).toEqual([9])
  })

  it('com o assistente desligado, ninguém recebe as posições possíveis', () => {
    for (const playerId of ['p1', 'p2']) {
      expect(view(afterRoundOne().events, playerId, false).possible).toBeNull()
    }
  })
})

describe('Tempo da vez', () => {
  it('vai para os dois papéis durante a partida, e some no fim', () => {
    expect(view(afterRoundOne().events, 'p2').timer).toEqual({ seconds: 60, leftMs: 42_000 })
    expect(view(captured().events, 'p1').timer).toBeNull()
  })
})

describe('Replay', () => {
  it('durante a partida, ninguém recebe o replay', () => {
    for (const playerId of ['p1', 'p2']) {
      expect(view(afterRoundOne().events, playerId).replay).toBeNull()
    }
  })

  it('no fim, todos recebem as posições de início e cada lance, na ordem', () => {
    const expected = {
      start: {
        fugitive: 1,
        pieces: [
          { id: 'detective-1', station: 8 },
          { id: 'detective-2', station: 12 },
          { id: 'police-1', station: 18 },
        ],
      },
      moves: [
        { round: 1, piece: 'fugitive', from: 1, to: 2, ticket: 'taxi' },
        { round: 1, piece: 'detective-1', from: 8, to: 2, ticket: 'taxi' },
      ],
    }

    expect(view(captured().events, 'p1').replay).toEqual(expected)
    expect(view(captured().events, 'p2').replay).toEqual(expected)
  })

  it('os lances dos detetives contam na rodada do fugitivo que acabou de andar', () => {
    const { moves } = replayOf(afterReveal().events)

    expect(moves.map((move) => [move.round, move.piece, move.to])).toEqual([
      [1, 'fugitive', 2],
      [1, 'detective-1', 10],
      [1, 'detective-2', 11],
      [1, 'police-1', 17],
      [2, 'fugitive', 3],
      [2, 'detective-1', 4],
      [2, 'detective-2', 5],
      [2, 'police-1', 16],
      [3, 'fugitive', 9],
    ])
  })

  it('o movimento duplo vira dois lances do fugitivo, um em cada rodada', () => {
    const { events } = play(
      game,
      initialState,
      start(1, 9, 12, 18),
      doubleMove([2, 'taxi'], [3, 'taxi']),
    )

    expect(replayOf(events).moves).toEqual([
      { round: 1, piece: 'fugitive', from: 1, to: 2, ticket: 'taxi' },
      { round: 2, piece: 'fugitive', from: 2, to: 3, ticket: 'taxi' },
    ])
  })
})

describe('Eventos projetados', () => {
  it('para os detetives, o início não diz onde o fugitivo começou', () => {
    const { events } = afterRoundOne()

    expect(projectEvents(events, 'detective')[0]).toEqual({
      type: 'GameStarted',
      mapId: 'tiny-city',
      rules: { ...BASE_RULES, maxPolice: 1 },
      detectives: start(1, 9, 12, 18).detectives,
    })
  })

  it('para os detetives, o movimento do fugitivo só diz a rodada e o bilhete', () => {
    const { events } = afterRoundOne()

    expect(projectEvents(events, 'detective')[1]).toEqual({
      type: 'FugitiveMoved',
      round: 1,
      ticket: 'taxi',
    })
  })

  it('os demais eventos são públicos e passam inteiros', () => {
    const { events } = afterReveal()

    expect(projectEvents(events, 'detective').slice(2)).toEqual(events.slice(2).map(publicCopy))
  })

  it('o fugitivo recebe os eventos inteiros', () => {
    const { events } = afterRoundOne()

    expect(projectEvents(events, 'fugitive')).toEqual(events)
  })
})

/** O que um detetive deve ver de cada evento depois do início. */
function publicCopy(event: GameEvent): object {
  if (event.type !== 'FugitiveMoved') return event
  return { type: event.type, round: event.round, ticket: event.ticket }
}
