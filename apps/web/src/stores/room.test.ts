import type { GameState } from '@foragido/contracts'
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { installServices, JOINED_ANA, JOINED_BIA } from '../testing/services'
import {
  aDetectiveView,
  aFugitiveView,
  aPlayingRoom,
  aRoom,
  detectiveState,
  fugitiveState,
} from '../testing/views'
import { useRoomStore } from './room'

const settings = { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 }
const ana = { ...JOINED_ANA, nickname: 'Ana' }
const bia = { ...JOINED_BIA, nickname: 'Bia' }

/** A store com Ana conectada na sala e o estado indicado já recebido. */
async function connectedAs(seat = ana) {
  const setup = installServices()
  setup.services.seats.remember(seat)
  const store = useRoomStore()
  store.enter(seat.roomCode)
  setup.realtime.last.handlers.status('online')
  await flushPromises()
  return { ...setup, store }
}

describe('Store da sala: criar e entrar', () => {
  it('criar a sala guarda a vaga do anfitrião na aba e no navegador', async () => {
    const { services, api } = installServices()

    const result = await useRoomStore().createRoom('Ana', settings)

    expect(result).toEqual({ ok: true, value: 'ABC234' })
    expect(api.createRoom).toHaveBeenCalledWith({ nickname: 'Ana', settings })
    expect(services.seats.current('ABC234')).toEqual(ana)
    expect(services.seats.last('ABC234')).toEqual(ana)
  })

  it('uma recusa ao criar a sala volta como erro, e nenhuma vaga é guardada', async () => {
    const { api, services } = installServices()
    api.createRoom.mockResolvedValueOnce({ ok: false, error: { code: 'invalid-nickname' } })

    const result = await useRoomStore().createRoom(' ', settings)

    expect(result).toEqual({ ok: false, error: { code: 'invalid-nickname' } })
    expect(services.seats.current('ABC234')).toBeNull()
  })

  it('entrar na sala pelo código guarda a vaga do jogador', async () => {
    const { api, services } = installServices()

    const result = await useRoomStore().joinRoom('abc234', 'Bia')

    expect(result).toEqual({ ok: true, value: 'ABC234' })
    expect(api.joinRoom).toHaveBeenCalledWith('abc234', { nickname: 'Bia' })
    expect(services.seats.current('ABC234')).toEqual(bia)
  })
})

describe('Store da sala: abrir a sala', () => {
  it('com vaga nesta aba, conecta com o token dela', () => {
    const { services, realtime } = installServices()
    services.seats.remember(ana)
    const store = useRoomStore()

    expect(store.enter('ABC234')).toBe('connecting')
    expect(realtime.last.token).toBe('token-ana')
    expect(store.seat).toEqual(ana)
  })

  it('sem vaga na aba, pede o apelido e oferece retomar a última vaga do navegador', () => {
    const { services, realtime, tab } = installServices()
    services.seats.remember(ana)
    tab.removeItem('foragido:seat:ABC234')
    const store = useRoomStore()

    expect(store.enter('ABC234')).toBe('needs-seat')
    expect(store.resumable).toEqual(ana)
    expect(realtime.opened).toHaveLength(0)
  })

  it('retomar a vaga do navegador conecta com ela e a guarda nesta aba', () => {
    const { services, realtime, tab } = installServices()
    services.seats.remember(ana)
    tab.removeItem('foragido:seat:ABC234')
    const store = useRoomStore()
    store.enter('ABC234')

    store.resume()

    expect(realtime.last.token).toBe('token-ana')
    expect(services.seats.current('ABC234')).toEqual(ana)
  })

  it('o estado da sala e o da partida ficam na store, e a cidade é carregada pelo mapa da sala', async () => {
    const { store, realtime, api } = await connectedAs()

    realtime.last.handlers.room(aPlayingRoom())
    realtime.last.handlers.game(detectiveState())
    await flushPromises()

    expect(store.status).toBe('online')
    expect(store.room?.status).toBe('playing')
    expect(store.view?.role).toBe('detective')
    expect(api.loadCity).toHaveBeenCalledWith('tiny-city')
    expect(store.city?.map.id).toBe('tiny-city')
    expect(store.me?.nickname).toBe('Ana')
    expect(store.isHost).toBe(true)
  })

  it('a cidade só é recarregada quando o mapa muda', async () => {
    const { realtime, api } = await connectedAs()

    realtime.last.handlers.room(aRoom())
    realtime.last.handlers.room(aRoom())
    await flushPromises()
    realtime.last.handlers.room(aRoom({ settings: { ...settings, mapId: 'rio-de-janeiro' } }))
    await flushPromises()

    expect(api.loadCity.mock.calls.map(([mapId]) => mapId)).toEqual(['tiny-city', 'rio-de-janeiro'])
  })

  it('token recusado: a vaga é esquecida e o jogador vê o aviso', async () => {
    const { store, realtime, services } = await connectedAs()

    realtime.last.handlers.status('unauthorized')

    expect(store.status).toBe('unauthorized')
    expect(store.seat).toBeNull()
    expect(services.seats.last('ABC234')).toBeNull()
    expect(store.error).toEqual({ code: 'invalid-session' })
  })

  it('sair fecha a conexão e limpa o estado', async () => {
    const { store, realtime } = await connectedAs()
    realtime.last.handlers.room(aRoom())

    store.leave()

    expect(realtime.last.closed).toBe(true)
    expect(store.room).toBeNull()
    expect(store.seat).toBeNull()
  })
})

describe('Store da sala: lobby', () => {
  it('escolher papel, configurar e iniciar vão como pedidos pelo socket', async () => {
    const { store, realtime } = await connectedAs()

    await store.chooseRole('detective')
    await store.updateSettings({ ...settings, detectives: 3 })
    await store.start()

    expect(realtime.last.requests).toEqual([
      { event: 'room:choose-role', payload: { role: 'detective' } },
      { event: 'room:update-settings', payload: { ...settings, detectives: 3 } },
      { event: 'room:start', payload: {} },
    ])
  })

  it('adicionar e tirar bots vão como pedidos pelo socket', async () => {
    const { store, realtime } = await connectedAs()

    await store.addBot('fugitive', 'medium')
    await store.removeBot('b1')

    expect(realtime.last.requests).toEqual([
      { event: 'room:add-bot', payload: { role: 'fugitive', difficulty: 'medium' } },
      { event: 'room:remove-bot', payload: { playerId: 'b1' } },
    ])
  })

  it('uma recusa do servidor vira o erro mostrado ao jogador, até ele dispensar', async () => {
    const { store, realtime } = await connectedAs()
    realtime.refuseNext({ code: 'not-ready', detail: 'no-fugitive' })

    await store.start()

    expect(store.error).toEqual({ code: 'not-ready', detail: 'no-fugitive' })
    store.dismissError()
    expect(store.error).toBeNull()
  })
})

describe('Store da sala: lances', () => {
  async function playingAs(seat: typeof ana, state: GameState) {
    const setup = await connectedAs(seat)
    setup.realtime.last.handlers.room(aPlayingRoom())
    setup.realtime.last.handlers.game(state)
    await flushPromises()
    return setup
  }

  it('na vez do detetive, a peça da vez já vem selecionada e as estações alcançáveis acendem', async () => {
    const turn = { actor: 'detective', pieceId: 'detective-1' } as const
    const { store } = await playingAs(ana, detectiveState(aDetectiveView({ turn })))

    expect(store.turnPiece).toEqual({ kind: 'detective', pieceId: 'detective-1' })
    expect(store.options.map((option) => option.station)).toEqual([3, 7, 8, 10, 15])
  })

  it('tocar numa estação acesa e escolher o bilhete envia o lance do detetive', async () => {
    const turn = { actor: 'detective', pieceId: 'detective-1' } as const
    const { store, realtime } = await playingAs(ana, detectiveState(aDetectiveView({ turn })))

    store.selectStation(15)
    expect(store.selected?.tickets.map((option) => option.ticket)).toEqual(['taxi', 'bus'])
    await store.chooseTicket('bus')

    expect(realtime.last.requests).toEqual([
      {
        event: 'game:move',
        payload: {
          type: 'MoveDetective',
          detectiveId: 'detective-1',
          move: { to: 15, ticket: 'bus' },
        },
      },
    ])
    expect(store.selected).toBeNull()
  })

  it('o fugitivo envia o próprio lance', async () => {
    const { store, realtime } = await playingAs(bia, fugitiveState())

    store.selectStation(2)
    await store.chooseTicket('black')

    expect(realtime.last.requests).toEqual([
      { event: 'game:move', payload: { type: 'MoveFugitive', move: { to: 2, ticket: 'black' } } },
    ])
  })

  it('fora da vez, ou numa estação apagada, nada é selecionado', async () => {
    const { store } = await playingAs(ana, detectiveState())

    store.selectStation(3)
    expect(store.selected).toBeNull()

    const own = await playingAs(bia, fugitiveState())
    own.store.selectStation(20)
    expect(own.store.selected).toBeNull()
  })

  it('movimento duplo: a primeira perna muda a prévia, e a segunda envia os dois lances juntos', async () => {
    const { store, realtime } = await playingAs(bia, fugitiveState())

    store.toggleDoubleMove()
    store.selectStation(2)
    await store.chooseTicket('taxi')
    expect(store.midway).toEqual({ to: 2, ticket: 'taxi' })
    expect(store.options.map((option) => option.station)).toEqual([1, 3, 8, 14])
    expect(realtime.last.requests).toEqual([])

    store.selectStation(14)
    await store.chooseTicket('metro')

    expect(realtime.last.requests).toEqual([
      {
        event: 'game:move',
        payload: {
          type: 'DoubleMoveFugitive',
          first: { to: 2, ticket: 'taxi' },
          second: { to: 14, ticket: 'metro' },
        },
      },
    ])
    expect(store.doubleMove).toBe(false)
    expect(store.midway).toBeNull()
  })

  it('cancelar desfaz a seleção e a primeira perna do movimento duplo', async () => {
    const { store } = await playingAs(bia, fugitiveState())
    store.toggleDoubleMove()
    store.selectStation(2)
    await store.chooseTicket('taxi')
    store.selectStation(14)

    store.cancel()

    expect(store.selected).toBeNull()
    expect(store.midway).toBeNull()
    expect(store.doubleMove).toBe(false)
  })

  it('um estado novo da partida limpa o lance em andamento', async () => {
    const { store, realtime } = await playingAs(bia, fugitiveState())
    store.selectStation(2)

    realtime.last.handlers.game(fugitiveState(aFugitiveView({ round: 2 }), 5))

    expect(store.selected).toBeNull()
    expect(store.game?.version).toBe(5)
  })

  it('um lance recusado mostra o motivo', async () => {
    const { store, realtime } = await playingAs(bia, fugitiveState())
    realtime.refuseNext({ code: 'illegal-move', detail: 'station-occupied' })

    store.selectStation(2)
    await store.chooseTicket('taxi')

    expect(store.error).toEqual({ code: 'illegal-move', detail: 'station-occupied' })
  })
})
