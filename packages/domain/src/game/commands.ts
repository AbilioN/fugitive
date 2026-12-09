import type { GameRules } from '../rules/game-rules'
import type { StationId } from '../shared/station-id'
import type { Move } from './move'
import type { DetectiveKind } from './state'

export interface StartingDetective {
  readonly id: string
  readonly kind: DetectiveKind
  readonly station: StationId
}

/** Inicia a partida com posições já sorteadas (ver `drawStartStations`). */
export interface StartGame {
  readonly type: 'StartGame'
  readonly rules: GameRules
  readonly fugitive: StationId
  /** Em ordem fixa de jogo. */
  readonly detectives: readonly StartingDetective[]
}

export interface MoveFugitive {
  readonly type: 'MoveFugitive'
  readonly move: Move
}

export interface MoveDetective {
  readonly type: 'MoveDetective'
  /** Detetive ou policial que está na vez. */
  readonly detectiveId: string
  readonly move: Move
}

export type GameCommand = StartGame | MoveFugitive | MoveDetective
