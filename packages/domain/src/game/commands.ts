import type { GameRules } from '../rules/game-rules'
import type { StationId } from '../shared/station-id'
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

export type GameCommand = StartGame
