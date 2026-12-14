import type { FugitiveMoved, GameEvent, GameStarted } from './events'

export type PublicGameStarted = Omit<GameStarted, 'fugitiveStation'>
export type PublicFugitiveMoved = Omit<FugitiveMoved, 'to'>

/**
 * Um evento como todos o veem: sem a estação inicial e sem os destinos do fugitivo. É o que os
 * detetives recebem (ADR-0006) e o que os bots detetives e o cálculo das posições possíveis usam
 * (ADR-0008).
 */
export type PublicGameEvent =
  PublicGameStarted | PublicFugitiveMoved | Exclude<GameEvent, GameStarted | FugitiveMoved>

/** Copia campo a campo, para que um campo secreto novo num evento nunca vaze por descuido. */
export function toPublicEvent(event: GameEvent): PublicGameEvent {
  switch (event.type) {
    case 'GameStarted':
      return {
        type: event.type,
        mapId: event.mapId,
        rules: event.rules,
        detectives: event.detectives,
      }
    case 'FugitiveMoved':
      return { type: event.type, round: event.round, ticket: event.ticket }
    default:
      return event
  }
}
