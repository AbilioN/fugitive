import type { GameRules } from '../rules/game-rules'
import type { StationId } from '../shared/station-id'
import type { StartingDetective } from './commands'

export interface GameStarted {
  readonly type: 'GameStarted'
  readonly mapId: string
  readonly rules: GameRules
  /** Segredo: só o fugitivo pode ver. */
  readonly fugitiveStation: StationId
  readonly detectives: readonly StartingDetective[]
}

export type GameEvent = GameStarted
