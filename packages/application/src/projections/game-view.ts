import {
  replay,
  type Assignment,
  type DetectiveKind,
  type EndReason,
  type FugitiveMoved,
  type GameEvent,
  type GameStarted,
  type StationId,
  type TicketCounts,
  type TicketType,
  type TicketWallet,
  type Winner,
} from '@foragido/domain'

/**
 * Projeções por papel (ADR-0006). O servidor guarda tudo; cada jogador recebe só a sua visão.
 * A posição real do fugitivo só aparece na `FugitiveView` e, no fim da partida, no trajeto.
 */

/** Bilhetes de uma peça. Policiais têm bilhetes ilimitados, e `Infinity` não existe em JSON. */
export type TicketsView = TicketCounts | 'unlimited'

export interface PieceView {
  readonly id: string
  readonly kind: DetectiveKind
  readonly station: StationId
  readonly tickets: TicketsView
  /** Id do jogador que controla a peça. */
  readonly controller: string
}

export interface LogEntryView {
  readonly round: number
  readonly ticket: TicketType
  readonly revealedAt: StationId | null
}

/** Onde o fugitivo terminou cada rodada. A rodada 0 é a estação de início. */
export interface PathStep {
  readonly round: number
  readonly station: StationId
}

export type TurnView =
  { readonly actor: 'fugitive' } | { readonly actor: 'detective'; readonly pieceId: string } | null

export interface GameResultView {
  readonly winner: Winner
  readonly reason: EndReason
}

/** O que todos sabem do fugitivo. A carteira é dedutível do diário e dos lances dos detetives. */
export interface FugitivePublicView {
  readonly tickets: TicketCounts
  readonly doubleMoves: number
  readonly lastRevealed: StationId | null
}

interface GameViewBase {
  readonly gameId: string
  readonly mapId: string
  readonly status: 'in-progress' | 'ended'
  readonly round: number
  readonly maxRounds: number
  readonly revealRounds: readonly number[]
  /** De quem é a vez; `null` depois do fim. */
  readonly turn: TurnView
  /** Detetives e policiais, na ordem de jogo. */
  readonly pieces: readonly PieceView[]
  readonly log: readonly LogEntryView[]
  readonly result: GameResultView | null
  /** Peças perseguidoras que quem recebe a visão controla. */
  readonly controlledPieces: readonly string[]
}

export interface FugitiveView extends GameViewBase {
  readonly role: 'fugitive'
  readonly fugitive: FugitivePublicView & {
    readonly station: StationId
    readonly path: readonly PathStep[]
  }
}

export interface DetectiveView extends GameViewBase {
  readonly role: 'detective'
  /** O trajeto só é revelado no fim da partida. */
  readonly fugitive: FugitivePublicView & { readonly path: readonly PathStep[] | null }
}

export type GameView = FugitiveView | DetectiveView

export type DetectiveGameStarted = Omit<GameStarted, 'fugitiveStation'>
export type DetectiveFugitiveMoved = Omit<FugitiveMoved, 'to'>

/** Um evento como os detetives o veem: sem a estação inicial e sem o destino do fugitivo. */
export type DetectiveEvent =
  DetectiveGameStarted | DetectiveFugitiveMoved | Exclude<GameEvent, GameStarted | FugitiveMoved>

export interface GameProjectionInput {
  readonly gameId: string
  /** Todos os eventos da partida, começando pelo `GameStarted`. */
  readonly events: readonly GameEvent[]
  readonly assignment: Assignment
  /** Quem vai receber a visão. Só o jogador do fugitivo recebe a `FugitiveView`. */
  readonly playerId: string
}

export function projectGame({
  gameId,
  events,
  assignment,
  playerId,
}: GameProjectionInput): GameView {
  const state = replay(events)
  if (state.status === 'not-started') {
    throw new Error(`A partida ${gameId} ainda não começou: não há o que projetar.`)
  }
  const controllers = new Map(assignment.pieces.map((piece) => [piece.pieceId, piece.controller]))
  const current = state.turn.actor === 'detectives' ? state.detectives[state.turn.index] : null
  const ended = state.status === 'ended'
  const base: GameViewBase = {
    gameId,
    mapId: state.mapId,
    status: state.status,
    round: state.round,
    maxRounds: state.rules.maxRounds,
    revealRounds: state.rules.revealRounds,
    turn: ended
      ? null
      : current
        ? { actor: 'detective', pieceId: current.id }
        : { actor: 'fugitive' },
    pieces: state.detectives.map((detective) => ({
      id: detective.id,
      kind: detective.kind,
      station: detective.station,
      tickets: ticketsView(detective.wallet),
      controller: controllers.get(detective.id) ?? '',
    })),
    log: state.log.map((entry) => ({
      round: entry.round,
      ticket: entry.ticket,
      revealedAt: entry.revealedAt ?? null,
    })),
    result: ended ? { winner: state.winner, reason: state.reason } : null,
    controlledPieces: assignment.pieces
      .filter((piece) => piece.controller === playerId)
      .map((piece) => piece.pieceId),
  }
  const known: FugitivePublicView = {
    tickets: state.fugitive.wallet.counts,
    doubleMoves: state.fugitive.doubleMoves,
    lastRevealed: state.lastRevealed,
  }

  if (assignment.fugitive === playerId) {
    return {
      ...base,
      role: 'fugitive',
      fugitive: { ...known, station: state.fugitive.station, path: fugitivePath(events) },
    }
  }
  return {
    ...base,
    role: 'detective',
    fugitive: { ...known, path: ended ? fugitivePath(events) : null },
  }
}

export function projectEvents(events: readonly GameEvent[], role: 'fugitive'): GameEvent[]
export function projectEvents(events: readonly GameEvent[], role: 'detective'): DetectiveEvent[]
export function projectEvents(
  events: readonly GameEvent[],
  role: 'fugitive' | 'detective',
): GameEvent[] | DetectiveEvent[]
export function projectEvents(
  events: readonly GameEvent[],
  role: 'fugitive' | 'detective',
): GameEvent[] | DetectiveEvent[] {
  return role === 'fugitive' ? [...events] : events.map(forDetectives)
}

/** Copia campo a campo, para que um campo secreto novo num evento nunca vaze por descuido. */
function forDetectives(event: GameEvent): DetectiveEvent {
  switch (event.type) {
    case 'GameStarted':
      return {
        type: event.type,
        mapId: event.mapId,
        rules: event.rules,
        detectives: event.detectives,
      }
    case 'FugitiveMoved':
      return { type: event.type, round: event.round, ticket: event.ticket }
    default:
      return event
  }
}

function fugitivePath(events: readonly GameEvent[]): PathStep[] {
  return events.flatMap((event): PathStep[] => {
    if (event.type === 'GameStarted') return [{ round: 0, station: event.fugitiveStation }]
    if (event.type === 'FugitiveMoved') return [{ round: event.round, station: event.to }]
    return []
  })
}

function ticketsView(wallet: TicketWallet): TicketsView {
  return wallet.unlimited ? 'unlimited' : wallet.counts
}
