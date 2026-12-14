import { describe, expect, it } from 'vitest'
import { memoryStorage } from '../testing/storage'
import { createSeats, type Seat } from './seats'

const ana: Seat = { roomCode: 'ABC234', playerId: 'p1', token: 'token-ana', nickname: 'Ana' }
const bia: Seat = { roomCode: 'ABC234', playerId: 'p2', token: 'token-bia', nickname: 'Bia' }

describe('Vaga do jogador no navegador (sessão por aba, com retomada)', () => {
  it('a vaga lembrada fica na aba e no navegador', () => {
    const seats = createSeats(memoryStorage(), memoryStorage())

    seats.remember(ana)

    expect(seats.current('ABC234')).toEqual(ana)
    expect(seats.last('ABC234')).toEqual(ana)
  })

  it('uma aba nova não herda a vaga de outra aba, mas pode retomar a última do navegador', () => {
    const browser = memoryStorage()
    createSeats(memoryStorage(), browser).remember(ana)

    const newTab = createSeats(memoryStorage(), browser)

    expect(newTab.current('ABC234')).toBeNull()
    expect(newTab.last('ABC234')).toEqual(ana)
  })

  it('duas abas são dois jogadores: cada uma guarda a sua vaga', () => {
    const browser = memoryStorage()
    const first = createSeats(memoryStorage(), browser)
    const second = createSeats(memoryStorage(), browser)

    first.remember(ana)
    second.remember(bia)

    expect(first.current('ABC234')).toEqual(ana)
    expect(second.current('ABC234')).toEqual(bia)
    expect(first.last('ABC234')).toEqual(bia)
  })

  it('uma vaga oferecida fica para outra aba retomar, sem mudar a vaga desta aba', () => {
    const browser = memoryStorage()
    const seats = createSeats(memoryStorage(), browser)
    seats.remember(ana)

    seats.offer(bia)

    expect(seats.current('ABC234')).toEqual(ana)
    expect(createSeats(memoryStorage(), browser).last('ABC234')).toEqual(bia)
  })

  it('cada sala tem a sua vaga, e o código vale em maiúsculas ou minúsculas', () => {
    const seats = createSeats(memoryStorage(), memoryStorage())

    seats.remember(ana)

    expect(seats.current('abc234')).toEqual(ana)
    expect(seats.current('XYZ789')).toBeNull()
  })

  it('esquecer a vaga apaga da aba e do navegador', () => {
    const seats = createSeats(memoryStorage(), memoryStorage())
    seats.remember(ana)

    seats.forget('ABC234')

    expect(seats.current('ABC234')).toBeNull()
    expect(seats.last('ABC234')).toBeNull()
  })

  it('um valor corrompido no armazenamento é ignorado', () => {
    const tab = memoryStorage({ 'foragido:seat:ABC234': '{"roomCode":' })
    const browser = memoryStorage({ 'foragido:seat:ABC234': '{"roomCode":"ABC234"}' })
    const seats = createSeats(tab, browser)

    expect(seats.current('ABC234')).toBeNull()
    expect(seats.last('ABC234')).toBeNull()
  })
})
