// @foragido/domain — Gameplay: regras puras, sem framework, I/O ou relógio (ADR-0001).
// Aggregate `Game` com event sourcing no padrão decider (ADR-0003).

export * from './shared/result'
export * from './shared/station-id'

export * from './tickets/ticket'
export * from './tickets/ticket-wallet'

export * from './map/city-graph'
export * from './rules/game-rules'

export type * from './game/commands'
export type * from './game/errors'
export type * from './game/events'
export type * from './game/move'
export type * from './game/state'
export * from './game/game'
export * from './game/legal-moves'
export * from './game/setup'
