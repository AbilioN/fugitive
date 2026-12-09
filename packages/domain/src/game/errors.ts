import type { InvalidRulesError } from '../rules/game-rules'
import type { IllegalMoveError } from './legal-moves'

export interface InvalidSetupError {
  readonly type: 'InvalidSetup'
  readonly problem:
    | 'detective-count'
    | 'police-count'
    | 'duplicate-id'
    | 'duplicate-station'
    | 'not-a-start-station'
}

/** Erros de domínio do Gameplay: sempre devolvidos em `Result`, nunca lançados. */
export type GameError =
  | InvalidRulesError
  | InvalidSetupError
  | IllegalMoveError
  | { readonly type: 'GameAlreadyStarted' }
  | { readonly type: 'GameNotStarted' }
  | { readonly type: 'GameOver' }
  | { readonly type: 'NotYourTurn' }
  | { readonly type: 'DoubleMoveUnavailable'; readonly reason: 'no-cards' | 'round-limit' }
