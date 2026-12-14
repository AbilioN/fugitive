import {
  possibleLocations,
  replay,
  toPublicEvent,
  type Assignment,
  type CityGraph,
  type DetectiveKind,
  type EndReason,
  type GameEvent,
  type PublicGameEvent,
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

/** Um lance da partida, de qualquer peça. `piece` é `fugitive` ou o id da peça perseguidora. */
export interface ReplayMove {
  readonly round: number
  readonly piece: string
  readonly from: StationId
  readonly to: StationId
  readonly ticket: TicketType
}

/** A partida inteira: as posições de início e os lances em ordem (ADR-0009). */
export interface ReplayView {
  readonly start: {
    readonly fugitive: StationId
    readonly pieces: readonly { readonly id: string; readonly station: StationId }[]
  }
  readonly moves: readonly ReplayMove[]
}

/** O tempo da vez: o total e quanto ainda falta, em ms, contado do envio (ADR-0009). */
export interface TimerView {
  readonly seconds: number
  readonly leftMs: number
}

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
  /**
   * Assistente de dedução (ADR-0009): onde o fugitivo pode estar, calculado só com os eventos
   * públicos. `null` com o assistente desligado.
   */
  readonly possible: readonly StationId[] | null
  /** O replay, só no fim da partida: ele mostra os lances do fugitivo. */
  readonly replay: ReplayView | null
  /** O tempo da vez; `null` sem limite, na vez de um bot e no fim. */
  readonly timer: TimerView | null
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

/** Um evento como os detetives o veem: o evento público do domínio, sem os segredos (ADR-0008). */
export type DetectiveEvent = PublicGameEvent

export interface GameProjectionInput {
  readonly gameId: string
  /** Todos os eventos da partida, começando pelo `GameStarted`. */
  readonly events: readonly GameEvent[]
  readonly assignment: Assignment
  /** Quem vai receber a visão. Só o jogador do fugitivo recebe a `FugitiveView`. */
  readonly playerId: string
  readonly graph: CityGraph
  /** O assistente de dedução da sala está ligado. */
  readonly deduction: boolean
  /** O tempo da vez, que a aplicação calcula com o relógio. Só vai durante a partida. */
  readonly timer: TimerView | null
}

export function projectGame({
  gameId,
  events,
  assignment,
  playerId,
  graph,
  deduction,
  timer,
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
    possible: deduction ? possibleLocations(graph, events.map(toPublicEvent)) : null,
    replay: ended ? replayOf(events) : null,
    timer: ended ? null : timer,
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
  // O `toPublicEvent` copia campo a campo: um campo secreto novo num evento nunca vaza.
  return role === 'fugitive' ? [...events] : events.map(toPublicEvent)
}

/**
 * O replay de uma partida a partir dos eventos. Os lances dos detetives contam na rodada do último
 * lance do fugitivo, e o movimento duplo vira dois lances, um em cada rodada.
 */
export function replayOf(events: readonly GameEvent[]): ReplayView {
  const started = events[0]
  if (started?.type !== 'GameStarted') {
    throw new Error('O replay precisa da partida desde o início.')
  }
  const moves: ReplayMove[] = []
  let fugitive = started.fugitiveStation
  let round = 1
  for (const event of events) {
    if (event.type === 'FugitiveMoved') {
      round = event.round
      moves.push({ round, piece: 'fugitive', from: fugitive, to: event.to, ticket: event.ticket })
      fugitive = event.to
    } else if (event.type === 'DetectiveMoved') {
      const { detectiveId: piece, from, to, ticket } = event
      moves.push({ round, piece, from, to, ticket })
    }
  }
  return {
    start: {
      fugitive: started.fugitiveStation,
      pieces: started.detectives.map(({ id, station }) => ({ id, station })),
    },
    moves,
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
