import type { RoomSettingsDto } from '@foragido/contracts'
import { describe, expect, it } from 'vitest'
import { createSeats } from '../session/seats'
import { installServices, JOINED_ANA, JOINED_BIA } from '../testing/services'
import { memoryStorage } from '../testing/storage'
import { quickMatch, quickMatchAgainstBots } from './quick-match'

const settings: RoomSettingsDto = {
  mapId: 'rio-de-janeiro',
  detectives: 3,
  police: 1,
  deduction: true,
  turnSeconds: 60,
}

describe('Partida rápida (desenvolvimento)', () => {
  it('cria a sala com a Ana, põe a Bia de fugitivo e a Ana de detetive, e inicia a partida', async () => {
    const { services, api, realtime } = installServices()

    const result = await quickMatch(services, settings)

    expect(result).toEqual({ ok: true, value: 'ABC234' })
    expect(api.createRoom).toHaveBeenCalledWith({ nickname: 'Ana', settings })
    expect(api.joinRoom).toHaveBeenCalledWith('ABC234', { nickname: 'Bia' })
    expect(realtime.opened.map(({ token, requests }) => ({ token, requests }))).toEqual([
      {
        token: 'token-bia',
        requests: [{ event: 'room:choose-role', payload: { role: 'fugitive' } }],
      },
      {
        token: 'token-ana',
        requests: [
          { event: 'room:choose-role', payload: { role: 'detective' } },
          { event: 'room:start', payload: {} },
        ],
      },
    ])
    expect(realtime.opened.every((connection) => connection.closed)).toBe(true)
  })

  it('esta aba fica com a vaga da Ana, e a da Bia fica para a aba nova retomar', async () => {
    const { services, browser } = installServices()

    await quickMatch(services, settings)

    expect(services.seats.current('ABC234')).toEqual({ ...JOINED_ANA, nickname: 'Ana' })
    const newTab = createSeats(memoryStorage(), browser)
    expect(newTab.current('ABC234')).toBeNull()
    expect(newTab.last('ABC234')).toEqual({ ...JOINED_BIA, nickname: 'Bia' })
  })

  it('se o servidor recusar um passo, para ali, devolve o erro e fecha a conexão', async () => {
    const { services, realtime } = installServices()
    realtime.refuseNext({ code: 'role-unavailable' })

    const result = await quickMatch(services, settings)

    expect(result).toEqual({ ok: false, error: { code: 'role-unavailable' } })
    expect(realtime.opened).toHaveLength(1)
    expect(realtime.last.closed).toBe(true)
    expect(services.seats.current('ABC234')).toBeNull()
  })

  it('se a sala não puder ser criada, ninguém entra', async () => {
    const { services, api, realtime } = installServices()
    api.createRoom.mockResolvedValueOnce({ ok: false, error: { code: 'map-not-found' } })

    const result = await quickMatch(services, settings)

    expect(result).toEqual({ ok: false, error: { code: 'map-not-found' } })
    expect(api.joinRoom).not.toHaveBeenCalled()
    expect(realtime.opened).toHaveLength(0)
  })
})

describe('Partida rápida contra bots (desenvolvimento)', () => {
  it('contra o bot fugitivo: a Ana é detetive, um bot é o fugitivo, e a partida começa', async () => {
    const { services, api, realtime } = installServices()

    const result = await quickMatchAgainstBots(services, settings, {
      play: 'detective',
      difficulty: 'medium',
    })

    expect(result).toEqual({ ok: true, value: 'ABC234' })
    expect(api.createRoom).toHaveBeenCalledWith({ nickname: 'Ana', settings })
    expect(api.joinRoom).not.toHaveBeenCalled()
    expect(realtime.opened.map(({ token, requests }) => ({ token, requests }))).toEqual([
      {
        token: 'token-ana',
        requests: [
          { event: 'room:choose-role', payload: { role: 'detective' } },
          { event: 'room:add-bot', payload: { role: 'fugitive', difficulty: 'medium' } },
          { event: 'room:start', payload: {} },
        ],
      },
    ])
    expect(realtime.last.closed).toBe(true)
    expect(services.seats.current('ABC234')).toEqual({ ...JOINED_ANA, nickname: 'Ana' })
  })

  it('contra bots detetives: a Bia é o fugitivo, e um bot fica com as peças de detetive', async () => {
    const { services, api, realtime } = installServices()

    await quickMatchAgainstBots(services, settings, { play: 'fugitive', difficulty: 'hard' })

    expect(api.createRoom).toHaveBeenCalledWith({ nickname: 'Bia', settings })
    expect(realtime.last.requests).toEqual([
      { event: 'room:choose-role', payload: { role: 'fugitive' } },
      { event: 'room:add-bot', payload: { role: 'detective', difficulty: 'hard' } },
      { event: 'room:start', payload: {} },
    ])
  })

  it('se o servidor recusar um passo, para ali e não guarda vaga', async () => {
    const { services, realtime } = installServices()
    realtime.refuseNext({ code: 'role-unavailable' })

    const result = await quickMatchAgainstBots(services, settings, {
      play: 'detective',
      difficulty: 'hard',
    })

    expect(result).toEqual({ ok: false, error: { code: 'role-unavailable' } })
    expect(realtime.last.requests).toHaveLength(1)
    expect(services.seats.current('ABC234')).toBeNull()
  })
})
