import { describe, expect, it } from 'vitest'
import {
  DetectiveEventSchema,
  DetectiveGameStateSchema,
  DetectiveViewSchema,
  FugitiveEventSchema,
  FugitiveGameStateSchema,
  FugitiveViewSchema,
  RoomViewSchema,
} from './views'

const tickets = { taxi: 9, bus: 8, metro: 4, black: 0 }

const detectiveView = {
  role: 'detective',
  gameId: 'game-1',
  mapId: 'tiny-city',
  status: 'in-progress',
  round: 2,
  maxRounds: 24,
  revealRounds: [3, 8, 13, 18, 24],
  turn: { actor: 'fugitive' },
  pieces: [
    { id: 'detective-1', kind: 'detective', station: 10, tickets, controller: 'p1' },
    { id: 'police-1', kind: 'police', station: 17, tickets: 'unlimited', controller: 'p1' },
  ],
  log: [{ round: 1, ticket: 'taxi', revealedAt: null }],
  fugitive: {
    tickets: { taxi: 5, bus: 3, metro: 3, black: 2 },
    doubleMoves: 2,
    lastRevealed: null,
    path: null,
  },
  possible: [2, 3, 8],
  replay: null,
  timer: { seconds: 60, leftMs: 41_500 },
  result: null,
  controlledPieces: ['detective-1', 'police-1'],
}

const fugitiveView = {
  ...detectiveView,
  role: 'fugitive',
  controlledPieces: [],
  fugitive: {
    ...detectiveView.fugitive,
    station: 2,
    path: [
      { round: 0, station: 1 },
      { round: 1, station: 2 },
    ],
  },
}

const rules = {
  maxRounds: 24,
  revealRounds: [3, 8, 13, 18, 24],
  detectives: { min: 2, max: 5 },
  maxPolice: 0,
  detectiveTickets: { taxi: 10, bus: 8, metro: 4 },
  fugitiveTickets: { taxi: 4, bus: 3, metro: 3 },
  blackTickets: 'one-per-detective',
  doubleMoves: 2,
}

const publicEvents = [
  { type: 'FugitiveRevealed', round: 3, station: 9 },
  { type: 'DoubleMoveUsed', round: 4 },
  { type: 'DetectiveMoved', detectiveId: 'detective-1', ticket: 'bus', from: 9, to: 15 },
  { type: 'DetectiveSkipped', detectiveId: 'detective-2', round: 4 },
  { type: 'RoundAdvanced', round: 5 },
  { type: 'GameEnded', winner: 'detectives', reason: 'captured' },
]

const startedForDetectives = {
  type: 'GameStarted',
  mapId: 'tiny-city',
  rules,
  detectives: [{ id: 'detective-1', kind: 'detective', station: 9 }],
}

const ok = (schema: { safeParse: (value: unknown) => { success: boolean } }, value: unknown) =>
  schema.safeParse(value).success

describe('Visão do detetive (o contrato é estrito)', () => {
  it('aceita a visão de um detetive', () => {
    expect(DetectiveViewSchema.parse(detectiveView)).toEqual(detectiveView)
  })

  it('recusa a estação do fugitivo', () => {
    expect(
      ok(DetectiveViewSchema, {
        ...detectiveView,
        fugitive: { ...detectiveView.fugitive, station: 2 },
      }),
    ).toBe(false)
  })

  it('recusa o trajeto do fugitivo antes do fim da partida', () => {
    const path = [{ round: 0, station: 1 }]
    const withPath = { ...detectiveView, fugitive: { ...detectiveView.fugitive, path } }

    expect(ok(DetectiveViewSchema, withPath)).toBe(false)
    expect(
      ok(DetectiveViewSchema, {
        ...withPath,
        status: 'ended',
        turn: null,
        result: { winner: 'fugitive', reason: 'fugitive-escaped' },
      }),
    ).toBe(true)
  })

  it('traz as posições possíveis do fugitivo, ou nada com o assistente desligado', () => {
    expect(ok(DetectiveViewSchema, { ...detectiveView, possible: null })).toBe(true)
    expect(ok(DetectiveViewSchema, { ...detectiveView, possible: [] })).toBe(true)
    expect(ok(DetectiveViewSchema, { ...detectiveView, possible: [0] })).toBe(false)
    expect(ok(FugitiveViewSchema, { ...fugitiveView, possible: null })).toBe(true)
    expect(ok(DetectiveViewSchema, { ...detectiveView, possible: undefined })).toBe(false)
  })

  it('traz o tempo da vez, ou nada sem limite de tempo', () => {
    expect(ok(DetectiveViewSchema, { ...detectiveView, timer: null })).toBe(true)
    expect(ok(FugitiveViewSchema, { ...fugitiveView, timer: { seconds: 30, leftMs: 0 } })).toBe(
      true,
    )
    expect(ok(DetectiveViewSchema, { ...detectiveView, timer: { seconds: 60, leftMs: -1 } })).toBe(
      false,
    )
    expect(
      ok(DetectiveViewSchema, {
        ...detectiveView,
        timer: { seconds: 60, leftMs: 1, deadline: 123 },
      }),
    ).toBe(false)
  })

  it('recusa o replay antes do fim da partida', () => {
    const replay = {
      start: { fugitive: 1, pieces: [{ id: 'detective-1', station: 8 }] },
      moves: [
        { round: 1, piece: 'fugitive', from: 1, to: 2, ticket: 'taxi' },
        { round: 1, piece: 'detective-1', from: 8, to: 2, ticket: 'taxi' },
      ],
    }
    const ended = {
      ...detectiveView,
      status: 'ended',
      turn: null,
      result: { winner: 'detectives', reason: 'captured' },
    }

    expect(ok(DetectiveViewSchema, { ...detectiveView, replay })).toBe(false)
    expect(ok(DetectiveViewSchema, { ...ended, replay })).toBe(true)
    const { status, turn, result } = ended
    expect(ok(FugitiveViewSchema, { ...fugitiveView, status, turn, result, replay })).toBe(true)
    expect(
      ok(DetectiveViewSchema, {
        ...ended,
        replay: { ...replay, moves: [{ ...replay.moves[0], secret: true }] },
      }),
    ).toBe(false)
  })

  it('recusa qualquer campo a mais, em qualquer nível', () => {
    expect(ok(DetectiveViewSchema, { ...detectiveView, secret: 1 })).toBe(false)
    expect(
      ok(DetectiveViewSchema, {
        ...detectiveView,
        pieces: [{ ...detectiveView.pieces[0], hiddenNote: 'x' }],
      }),
    ).toBe(false)
  })

  it('a visão do fugitivo não passa por visão de detetive', () => {
    expect(ok(DetectiveViewSchema, fugitiveView)).toBe(false)
  })
})

describe('Visão do fugitivo', () => {
  it('aceita a posição e o trajeto', () => {
    expect(FugitiveViewSchema.parse(fugitiveView)).toEqual(fugitiveView)
  })
})

describe('Eventos', () => {
  it('para os detetives, o início não traz a estação do fugitivo', () => {
    expect(ok(DetectiveEventSchema, startedForDetectives)).toBe(true)
    expect(ok(DetectiveEventSchema, { ...startedForDetectives, fugitiveStation: 1 })).toBe(false)
  })

  it('para os detetives, o movimento do fugitivo não traz o destino', () => {
    expect(ok(DetectiveEventSchema, { type: 'FugitiveMoved', round: 1, ticket: 'taxi' })).toBe(true)
    expect(
      ok(DetectiveEventSchema, { type: 'FugitiveMoved', round: 1, ticket: 'taxi', to: 2 }),
    ).toBe(false)
  })

  it('os eventos públicos valem para os dois papéis', () => {
    for (const event of publicEvents) {
      expect(ok(DetectiveEventSchema, event)).toBe(true)
      expect(ok(FugitiveEventSchema, event)).toBe(true)
    }
  })

  it('o fugitivo recebe os eventos com os segredos dele', () => {
    expect(ok(FugitiveEventSchema, { ...startedForDetectives, fugitiveStation: 1 })).toBe(true)
    expect(
      ok(FugitiveEventSchema, { type: 'FugitiveMoved', round: 1, ticket: 'taxi', to: 2 }),
    ).toBe(true)
  })
})

describe('Estado da partida enviado a cada jogador', () => {
  it('traz a versão, a visão e os eventos novos do papel', () => {
    const detective = {
      version: 2,
      view: detectiveView,
      events: [{ type: 'FugitiveMoved', round: 1, ticket: 'taxi' }],
    }

    expect(ok(DetectiveGameStateSchema, detective)).toBe(true)
    expect(
      ok(FugitiveGameStateSchema, {
        version: 2,
        view: fugitiveView,
        events: [{ type: 'FugitiveMoved', round: 1, ticket: 'taxi', to: 2 }],
      }),
    ).toBe(true)
    expect(
      ok(DetectiveGameStateSchema, {
        ...detective,
        events: [{ type: 'FugitiveMoved', round: 1, ticket: 'taxi', to: 2 }],
      }),
    ).toBe(false)
  })
})

describe('Visão da sala', () => {
  it('traz configuração, jogadores e peças', () => {
    expect(
      ok(RoomViewSchema, {
        code: 'ABC234',
        hostId: 'p1',
        settings: { mapId: 'tiny-city', detectives: 2, police: 0 },
        players: [
          { id: 'p1', nickname: 'Ana', role: 'detective', connected: true, bot: null },
          { id: 'p2', nickname: 'Bia', role: null, connected: false, bot: null },
        ],
        status: 'lobby',
        assignment: null,
      }),
    ).toBe(true)
  })

  it('marca os bots com a dificuldade, e quem joga de verdade com null', () => {
    const room = (bot: unknown) => ({
      code: 'ABC234',
      hostId: 'p1',
      settings: { mapId: 'tiny-city', detectives: 2, police: 0 },
      players: [{ id: 'b1', nickname: 'Bot 1', role: 'fugitive', connected: false, bot }],
      status: 'lobby',
      assignment: null,
    })

    for (const bot of ['easy', 'medium', 'hard', null])
      expect(ok(RoomViewSchema, room(bot))).toBe(true)
    expect(ok(RoomViewSchema, room('genio'))).toBe(false)
    expect(ok(RoomViewSchema, room(undefined))).toBe(false)
  })
})
