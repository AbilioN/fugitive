/** Tipos de bilhete do jogo. São fixos: cada transporte de uma cidade mapeia para um deles. */
export const TICKET_TYPES = ['taxi', 'bus', 'metro', 'black'] as const

export type TicketType = (typeof TICKET_TYPES)[number]

/** Bilhetes comuns (todos menos o preto), usados pelos detetives. */
export type BasicTicketType = Exclude<TicketType, 'black'>

export type TicketCounts = Readonly<Record<TicketType, number>>
