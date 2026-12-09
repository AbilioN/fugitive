import { err, ok, type Result } from '../shared/result'
import { TICKET_TYPES, type TicketCounts, type TicketType } from './ticket'

/** Bilhetes de um jogador. Valor imutável: toda operação devolve uma carteira nova. */
export interface TicketWallet {
  readonly counts: TicketCounts
  /** Policiais (modo policial) têm bilhetes ilimitados. */
  readonly unlimited: boolean
}

export interface NoTicketError {
  readonly type: 'NoTicket'
  readonly ticket: TicketType
}

const EMPTY: TicketCounts = { taxi: 0, bus: 0, metro: 0, black: 0 }

export function createWallet(counts: Partial<Record<TicketType, number>>): TicketWallet {
  return { counts: { ...EMPTY, ...counts }, unlimited: false }
}

export function unlimitedWallet(): TicketWallet {
  return { counts: EMPTY, unlimited: true }
}

export function ticketCount(wallet: TicketWallet, ticket: TicketType): number {
  return wallet.unlimited ? Number.POSITIVE_INFINITY : wallet.counts[ticket]
}

export function hasTicket(wallet: TicketWallet, ticket: TicketType): boolean {
  return ticketCount(wallet, ticket) > 0
}

export function spendTicket(
  wallet: TicketWallet,
  ticket: TicketType,
): Result<TicketWallet, NoTicketError> {
  if (!hasTicket(wallet, ticket)) return err({ type: 'NoTicket', ticket })
  return ok(withdrawTicket(wallet, ticket))
}

/** Retira um bilhete sem validar. Só para aplicar fatos já validados (evolve). */
export function withdrawTicket(wallet: TicketWallet, ticket: TicketType): TicketWallet {
  return wallet.unlimited ? wallet : withCount(wallet, ticket, -1)
}

export function receiveTicket(wallet: TicketWallet, ticket: TicketType): TicketWallet {
  return wallet.unlimited ? wallet : withCount(wallet, ticket, 1)
}

export function walletTotal(wallet: TicketWallet): number {
  return TICKET_TYPES.reduce((sum, ticket) => sum + ticketCount(wallet, ticket), 0)
}

function withCount(wallet: TicketWallet, ticket: TicketType, delta: number): TicketWallet {
  return { ...wallet, counts: { ...wallet.counts, [ticket]: wallet.counts[ticket] + delta } }
}
