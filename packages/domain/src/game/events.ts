import type { GameRules } from '../rules/game-rules'
import type { StationId } from '../shared/station-id'
import type { TicketType } from '../tickets/ticket'
import type { StartingDetective } from './commands'
import type { EndReason, Winner } from './state'

export interface GameStarted {
  readonly type: 'GameStarted'
  readonly mapId: string
  readonly rules: GameRules
  /** Segredo: só o fugitivo pode ver. */
  readonly fugitiveStation: StationId
  readonly detectives: readonly StartingDetective[]
}

/** O fugitivo preencheu a entrada `round` do diário. `to` é segredo: só o fugitivo pode ver. */
export interface FugitiveMoved {
  readonly type: 'FugitiveMoved'
  readonly round: number
  readonly ticket: TicketType
  readonly to: StationId
}

/** Aparição: o fugitivo revela a estação em que terminou a rodada `round`. Público para todos. */
export interface FugitiveRevealed {
  readonly type: 'FugitiveRevealed'
  readonly round: number
  readonly station: StationId
}

/** Um detetive (ou policial) se moveu. O bilhete gasto por um detetive vai para o fugitivo. */
export interface DetectiveMoved {
  readonly type: 'DetectiveMoved'
  readonly detectiveId: string
  readonly ticket: TicketType
  readonly from: StationId
  readonly to: StationId
}

/** O detetive não tinha bilhete nem movimento válido e ficou parado nesta rodada. */
export interface DetectiveSkipped {
  readonly type: 'DetectiveSkipped'
  readonly detectiveId: string
  readonly round: number
}

/** Começou a rodada `round`: é a vez do fugitivo. */
export interface RoundAdvanced {
  readonly type: 'RoundAdvanced'
  readonly round: number
}

/** O fugitivo gastou uma carta de movimento duplo a partir da rodada `round`. */
export interface DoubleMoveUsed {
  readonly type: 'DoubleMoveUsed'
  readonly round: number
}

export interface GameEnded {
  readonly type: 'GameEnded'
  readonly winner: Winner
  readonly reason: EndReason
}

export type GameEvent =
  | GameStarted
  | FugitiveMoved
  | FugitiveRevealed
  | DoubleMoveUsed
  | DetectiveMoved
  | DetectiveSkipped
  | RoundAdvanced
  | GameEnded
