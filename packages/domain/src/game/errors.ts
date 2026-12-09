import type { InvalidRulesError } from '../rules/game-rules'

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
  InvalidRulesError | InvalidSetupError | { readonly type: 'GameAlreadyStarted' }
