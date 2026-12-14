import type {
  DetectiveGameState,
  DetectiveViewDto,
  FugitiveGameState,
  FugitiveViewDto,
  RoomViewDto,
} from '@foragido/contracts'

// Visões de exemplo no tiny-city, no formato exato do contrato (views.test.ts confere isso):
// Ana (p1) controla os dois detetives, em 9 e 12, e Bia (p2) é o fugitivo, em 1.

export const ROOM_CODE = 'ABC234'

export const ASSIGNMENT = {
  fugitive: 'p2',
  pieces: [
    { pieceId: 'detective-1', kind: 'detective', controller: 'p1' },
    { pieceId: 'detective-2', kind: 'detective', controller: 'p1' },
  ],
} as const satisfies RoomViewDto['assignment']

export function aRoom(overrides: Partial<RoomViewDto> = {}): RoomViewDto {
  return {
    code: ROOM_CODE,
    hostId: 'p1',
    settings: { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 },
    players: [
      { id: 'p1', nickname: 'Ana', role: 'detective', connected: true, bot: null },
      { id: 'p2', nickname: 'Bia', role: 'fugitive', connected: true, bot: null },
    ],
    status: 'lobby',
    assignment: null,
    ...overrides,
  }
}

export function aPlayingRoom(overrides: Partial<RoomViewDto> = {}): RoomViewDto {
  return aRoom({
    status: 'playing',
    assignment: { fugitive: ASSIGNMENT.fugitive, pieces: [...ASSIGNMENT.pieces] },
    ...overrides,
  })
}

const DETECTIVE_TICKETS = { taxi: 10, bus: 8, metro: 4, black: 0 }

const shared = {
  gameId: 'game-1',
  mapId: 'tiny-city',
  status: 'in-progress',
  round: 1,
  maxRounds: 24,
  revealRounds: [3, 8, 13, 18, 24],
  turn: { actor: 'fugitive' },
  pieces: [
    {
      id: 'detective-1',
      kind: 'detective',
      station: 9,
      tickets: DETECTIVE_TICKETS,
      controller: 'p1',
    },
    {
      id: 'detective-2',
      kind: 'detective',
      station: 12,
      tickets: DETECTIVE_TICKETS,
      controller: 'p1',
    },
  ],
  log: [],
  // Antes do primeiro lance: os inícios possíveis do mapa, fora os dos detetives.
  possible: [1, 3, 4, 5, 7, 8, 10, 11, 13, 15, 16, 17, 18, 19, 21, 23],
  replay: null,
  // Sem contagem nos exemplos: os testes do tempo da vez põem a sua.
  timer: null,
  result: null,
} as const satisfies Partial<FugitiveViewDto>

const FUGITIVE_PUBLIC = {
  tickets: { taxi: 4, bus: 3, metro: 3, black: 2 },
  doubleMoves: 2,
  lastRevealed: null,
}

export function aFugitiveView(overrides: Partial<FugitiveViewDto> = {}): FugitiveViewDto {
  return {
    ...shared,
    revealRounds: [...shared.revealRounds],
    pieces: [...shared.pieces],
    possible: [...shared.possible],
    log: [],
    role: 'fugitive',
    controlledPieces: [],
    fugitive: { ...FUGITIVE_PUBLIC, station: 1, path: [{ round: 0, station: 1 }] },
    ...overrides,
  }
}

export function aDetectiveView(overrides: Partial<DetectiveViewDto> = {}): DetectiveViewDto {
  return {
    ...shared,
    revealRounds: [...shared.revealRounds],
    pieces: [...shared.pieces],
    possible: [...shared.possible],
    log: [],
    role: 'detective',
    controlledPieces: ['detective-1', 'detective-2'],
    fugitive: { ...FUGITIVE_PUBLIC, path: null },
    ...overrides,
  }
}

export function fugitiveState(view = aFugitiveView(), version = 1): FugitiveGameState {
  return { version, view, events: [] }
}

export function detectiveState(view = aDetectiveView(), version = 1): DetectiveGameState {
  return { version, view, events: [] }
}
