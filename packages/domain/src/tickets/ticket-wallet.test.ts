import { describe, expect, it } from 'vitest'
import {
  createWallet,
  hasTicket,
  receiveTicket,
  spendTicket,
  ticketCount,
  unlimitedWallet,
  walletTotal,
} from './ticket-wallet'

describe('TicketWallet', () => {
  it('começa com as quantidades informadas e zero nos demais tipos', () => {
    const wallet = createWallet({ taxi: 10, bus: 8 })

    expect(ticketCount(wallet, 'taxi')).toBe(10)
    expect(ticketCount(wallet, 'bus')).toBe(8)
    expect(ticketCount(wallet, 'metro')).toBe(0)
    expect(ticketCount(wallet, 'black')).toBe(0)
  })

  it('gastar um bilhete reduz a quantidade daquele tipo em um', () => {
    const result = spendTicket(createWallet({ taxi: 2 }), 'taxi')

    expect(result.ok && ticketCount(result.value, 'taxi')).toBe(1)
  })

  it('não permite gastar um bilhete que a carteira não tem', () => {
    const wallet = createWallet({ taxi: 1 })

    expect(hasTicket(wallet, 'metro')).toBe(false)
    expect(spendTicket(wallet, 'metro')).toEqual({
      ok: false,
      error: { type: 'NoTicket', ticket: 'metro' },
    })
  })

  it('receber um bilhete aumenta a quantidade daquele tipo em um', () => {
    expect(ticketCount(receiveTicket(createWallet({}), 'bus'), 'bus')).toBe(1)
  })

  it('não altera a carteira original (valor imutável)', () => {
    const wallet = createWallet({ taxi: 1 })

    spendTicket(wallet, 'taxi')
    receiveTicket(wallet, 'bus')

    expect(ticketCount(wallet, 'taxi')).toBe(1)
    expect(ticketCount(wallet, 'bus')).toBe(0)
  })

  it('o total soma os bilhetes de todos os tipos', () => {
    expect(walletTotal(createWallet({ taxi: 4, bus: 3, metro: 3, black: 5 }))).toBe(15)
  })

  it('carteira ilimitada sempre tem bilhete e não muda ao gastar nem ao receber', () => {
    const wallet = unlimitedWallet()
    const spent = spendTicket(wallet, 'metro')

    expect(hasTicket(wallet, 'metro')).toBe(true)
    expect(spent).toEqual({ ok: true, value: wallet })
    expect(receiveTicket(wallet, 'taxi')).toBe(wallet)
    expect(ticketCount(wallet, 'bus')).toBe(Number.POSITIVE_INFINITY)
  })
})
