import type { GameRules } from '../rules/game-rules'
import type { StationId } from '../shared/station-id'
import type { TicketCounts, TicketType } from '../tickets/ticket'
import type { TicketWallet } from '../tickets/ticket-wallet'

/** Policiais (modo policial) jogam como detetives, mas com bilhetes ilimitados. */
export type DetectiveKind = 'detective' | 'police'

export interface Detective {
  readonly id: string
  readonly kind: DetectiveKind
  readonly station: StationId
  readonly wallet: TicketWallet
}

export interface Fugitive {
  /** Posição real. Segredo: as projeções da aplicação a escondem dos detetives. */
  readonly station: StationId
  readonly wallet: TicketWallet
  readonly doubleMoves: number
}

/** Uma entrada do diário de viagem: o bilhete usado na rodada e, nas aparições, a estação. */
export interface TravelLogEntry {
  readonly round: number
  readonly ticket: TicketType
  readonly revealedAt?: StationId
}

/** De quem é a vez. Na fase dos detetives, `index` aponta o próximo a jogar e `moved` conta quem se moveu. */
export type Turn =
  | { readonly actor: 'fugitive' }
  | { readonly actor: 'detectives'; readonly index: number; readonly moved: number }

export type Winner = 'fugitive' | 'detectives'

export type EndReason = 'captured' | 'fugitive-trapped' | 'fugitive-escaped' | 'detectives-stuck'

interface Match {
  readonly mapId: string
  readonly rules: GameRules
  readonly fugitive: Fugitive
  /** Em ordem fixa de jogo. */
  readonly detectives: readonly Detective[]
  /** Rodada atual: a próxima entrada do diário (vez do fugitivo) ou a última preenchida (vez dos detetives). */
  readonly round: number
  readonly log: readonly TravelLogEntry[]
  readonly lastRevealed: StationId | null
  /** Bilhetes gastos pelo fugitivo, que saem do jogo. */
  readonly discarded: TicketCounts
  readonly turn: Turn
}

export interface NotStartedGame {
  readonly status: 'not-started'
}

export interface ActiveGame extends Match {
  readonly status: 'in-progress'
}

export interface FinishedGame extends Match {
  readonly status: 'ended'
  readonly winner: Winner
  readonly reason: EndReason
}

export type GameState = NotStartedGame | ActiveGame | FinishedGame
