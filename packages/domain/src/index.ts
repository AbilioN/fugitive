// @foragido/domain — regras puras, sem framework, I/O ou relógio (ADR-0001).
// Gameplay: aggregate `Game` com event sourcing no padrão decider (ADR-0003).
// Lobby: regras de sala (ADR-0006).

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
export * from './game/possible-locations'
export * from './game/public-events'
export * from './game/setup'

export * from './lobby/room'
