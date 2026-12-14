// @foragido/application: casos de uso (commands/queries), ports e projeções por papel.
// Depende só de @foragido/domain; o servidor implementa os ports (ADR-0001 e ADR-0006).

export * from './application'
export type * from './errors'
export type * from './ports'
export * from './projections/game-view'
export * from './projections/room-view'
export type * from './use-cases/games'
export type * from './use-cases/rooms'
