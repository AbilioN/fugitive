import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithServices } from '../testing/mount'
import { ANA, openRoom } from '../testing/room'
import RoomView from './RoomView.vue'
import { aPlayingRoom, aRoom, detectiveState } from '../testing/views'

let mounted: VueWrapper | undefined
afterEach(() => {
  mounted?.unmount()
})

async function open(options: Parameters<typeof openRoom>[0] = {}) {
  const setup = await openRoom(options)
  mounted = setup.wrapper
  return setup
}

describe('Página da sala: entrar', () => {
  it('com vaga nesta aba, conecta e mostra o lobby quando a sala chega', async () => {
    const { wrapper, realtime } = await open({ room: aRoom() })

    expect(realtime.last.token).toBe('token-ana')
    expect(wrapper.find('[data-testid="lobby"]').exists()).toBe(true)
  })

  it('sem vaga, pede o apelido; entrar guarda a vaga e conecta', async () => {
    const { wrapper, api, realtime } = await open({ seat: null })
    const form = wrapper.get('[aria-label="Entrar na sala"]')

    await form.get('input[name="nickname"]').setValue('Bia')
    await form.trigger('submit')
    await flushPromises()

    expect(api.joinRoom).toHaveBeenCalledWith('ABC234', { nickname: 'Bia' })
    expect(realtime.last.token).toBe('token-bia')
  })

  it('uma recusa ao entrar aparece no formulário', async () => {
    const { wrapper, api } = await open({ seat: null })
    api.joinRoom.mockResolvedValueOnce({ ok: false, error: { code: 'room-not-in-lobby' } })

    await wrapper.get('[aria-label="Entrar na sala"]').trigger('submit')
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('já começou')
  })

  it('se o navegador lembra uma vaga nesta sala, oferece continuar com ela nesta aba', async () => {
    const { wrapper, realtime } = await openRoomRemembered()
    const resume = wrapper.get('[data-testid="resume"]')
    expect(resume.text()).toBe('Continuar como Ana')
    expect(realtime.opened).toHaveLength(0)

    await resume.trigger('click')
    await flushPromises()

    expect(realtime.last.token).toBe('token-ana')
  })

  it('aberta com ?retomar, a aba retoma sozinha a vaga do navegador e limpa o endereço', async () => {
    const { wrapper, realtime, router } = await openRoomRemembered('/sala/ABC234?retomar=1')

    expect(realtime.last.token).toBe('token-ana')
    expect(wrapper.find('[aria-label="Entrar na sala"]').exists()).toBe(false)
    await vi.waitFor(() => {
      expect(router.currentRoute.value.fullPath).toBe('/sala/ABC234')
    })
  })

  it('aberta com ?retomar, mas sem vaga no navegador, pede o apelido', async () => {
    const { wrapper, realtime } = await open({ seat: null, path: '/sala/ABC234?retomar=1' })

    expect(wrapper.find('[aria-label="Entrar na sala"]').exists()).toBe(true)
    expect(realtime.opened).toHaveLength(0)
  })
})

/** Abre a sala numa "aba nova": o navegador lembra a vaga da Ana, mas esta aba não tem vaga. */
async function openRoomRemembered(path = '/sala/ABC234') {
  const setup = await mountWithServices(RoomView, {
    path,
    prepare: ({ services, tab }) => {
      services.seats.remember(ANA)
      tab.removeItem('foragido:seat:ABC234')
    },
  })
  mounted = setup.wrapper
  await flushPromises()
  return setup
}

describe('Página da sala: conexão', () => {
  it('reconectando, avisa o jogador', async () => {
    const { wrapper, realtime } = await open({ room: aRoom() })

    realtime.last.handlers.status('reconnecting')
    await flushPromises()

    expect(wrapper.get('[data-testid="connection"]').text()).toMatch(/Reconectando/)
  })

  it('sessão recusada: avisa e oferece voltar ao início', async () => {
    const { wrapper, realtime } = await open({ room: aRoom() })

    realtime.last.handlers.status('unauthorized')
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('não vale mais')
    expect(wrapper.get('a[href="/"]').text()).toContain('início')
  })

  it('com a partida em andamento, mostra a tela do jogo', async () => {
    const { wrapper } = await open({ room: aPlayingRoom(), game: detectiveState() })

    expect(wrapper.find('[data-testid="game-screen"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="lobby"]').exists()).toBe(false)
  })
})

describe('Lobby', () => {
  it('lista os jogadores com papel, presença e quem é o anfitrião', async () => {
    const room = aRoom({
      players: [
        { id: 'p1', nickname: 'Ana', role: 'detective', connected: true, bot: null },
        { id: 'p2', nickname: 'Bia', role: null, connected: false, bot: null },
      ],
    })
    const { wrapper } = await open({ room })

    const players = wrapper.get('[data-testid="players"]').text()
    expect(players).toContain('Ana')
    expect(players).toContain('anfitrião')
    expect(players).toContain('Detetive')
    expect(players).toContain('Bia')
    expect(players).toContain('sem papel')
    expect(players).toContain('offline')
  })

  it('o link de convite leva direto para a sala', async () => {
    const { wrapper } = await open({ room: aRoom() })

    const link = wrapper.get<HTMLInputElement>('[data-testid="invite-link"]').element.value
    expect(link).toMatch(/\/sala\/ABC234$/)
  })

  it('escolher papel envia o pedido; tocar de novo no papel atual desmarca', async () => {
    const { wrapper, realtime } = await open({ room: aRoom() })

    const buttons = wrapper.findAll('[data-testid="roles"] button')
    expect(buttons.map((button) => button.text())).toEqual(['Fugitivo', 'Detetive'])
    expect(buttons[1]?.attributes('aria-pressed')).toBe('true')
    await buttons[0]?.trigger('click')
    await buttons[1]?.trigger('click')

    expect(realtime.last.requests).toEqual([
      { event: 'room:choose-role', payload: { role: 'fugitive' } },
      { event: 'room:choose-role', payload: { role: null } },
    ])
  })

  it('o anfitrião configura o mapa, os detetives e os policiais', async () => {
    const { wrapper, realtime } = await open({ room: aRoom() })
    await flushPromises()

    await wrapper.get('[data-testid="settings"] input[name="detectives"]').setValue('3')
    await wrapper.get('[data-testid="settings"] select[name="map"]').setValue('rio-de-janeiro')

    expect(realtime.last.requests).toEqual([
      {
        event: 'room:update-settings',
        payload: { mapId: 'tiny-city', detectives: 3, police: 0, deduction: true, turnSeconds: 60 },
      },
      {
        event: 'room:update-settings',
        payload: {
          mapId: 'rio-de-janeiro',
          detectives: 2,
          police: 0,
          deduction: true,
          turnSeconds: 60,
        },
      },
    ])
  })

  it('mudar os detetives troca para o mapa indicado, numa atualização só (ADR-0010)', async () => {
    const settings = {
      mapId: 'rio-de-janeiro',
      detectives: 3,
      police: 0,
      deduction: true,
      turnSeconds: 60,
    }
    const { wrapper, realtime } = await open({ room: aRoom({ settings }) })
    await flushPromises()

    const options = wrapper.findAll('[data-testid="settings"] select[name="map"] option')
    expect(options.map((option) => option.text())).toContain(
      'Rio de Janeiro · 72 estações · 3–4 detetives',
    )
    await wrapper.get('[data-testid="settings"] input[name="detectives"]').setValue('2')

    expect(realtime.last.requests).toEqual([
      {
        event: 'room:update-settings',
        payload: { ...settings, mapId: 'rio-centro-sul', detectives: 2 },
      },
    ])
  })

  it('o anfitrião liga e desliga o assistente de dedução', async () => {
    const { wrapper, realtime } = await open({ room: aRoom() })
    await flushPromises()

    const deduction = wrapper.get('[data-testid="settings"] input[name="deduction"]')
    expect((deduction.element as HTMLInputElement).checked).toBe(true)
    await deduction.setValue(false)

    expect(realtime.last.requests).toEqual([
      {
        event: 'room:update-settings',
        payload: {
          mapId: 'tiny-city',
          detectives: 2,
          police: 0,
          deduction: false,
          turnSeconds: 60,
        },
      },
    ])
  })

  it('o anfitrião escolhe o tempo por vez, de sem limite a 120 segundos', async () => {
    const { wrapper, realtime } = await open({ room: aRoom() })
    await flushPromises()

    const select = wrapper.get('[data-testid="settings"] select[name="turn-seconds"]')
    expect(select.findAll('option').map((option) => option.text())).toEqual([
      'Sem limite',
      '30 s',
      '60 s',
      '120 s',
    ])
    expect((select.element as HTMLSelectElement).value).toBe('60')
    await select.setValue('30')

    expect(realtime.last.requests).toEqual([
      {
        event: 'room:update-settings',
        payload: { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 30 },
      },
    ])
  })

  it('só o anfitrião inicia; uma recusa aparece para ele', async () => {
    const { wrapper, realtime } = await open({ room: aRoom() })
    realtime.refuseNext({ code: 'not-ready', detail: 'no-fugitive' })

    await wrapper.get('[data-testid="start"]').trigger('click')
    await flushPromises()

    expect(realtime.last.requests).toEqual([{ event: 'room:start', payload: {} }])
    expect(wrapper.get('[role="alert"]').text()).toContain('fugitivo')
  })

  it('os bots aparecem com o selo da dificuldade no lugar da presença', async () => {
    const room = aRoom({
      players: [
        { id: 'p1', nickname: 'Ana', role: 'detective', connected: true, bot: null },
        { id: 'b1', nickname: 'Bot 1', role: 'fugitive', connected: false, bot: 'hard' },
      ],
    })
    const { wrapper } = await open({ room })

    const bot = wrapper.findAll('[data-testid="players"] li')[1]
    expect(bot?.text()).toContain('Bot 1')
    expect(bot?.text()).toContain('bot · difícil')
    expect(bot?.text()).not.toContain('offline')
  })

  it('o anfitrião adiciona um bot com papel e dificuldade, e tira um bot', async () => {
    const room = aRoom({
      players: [
        { id: 'p1', nickname: 'Ana', role: 'detective', connected: true, bot: null },
        { id: 'b1', nickname: 'Bot 1', role: 'detective', connected: false, bot: 'easy' },
      ],
    })
    const { wrapper, realtime } = await open({ room })
    const form = wrapper.get('[aria-label="Adicionar bot"]')

    await form.get('select[name="bot-role"]').setValue('fugitive')
    await form.get('select[name="bot-difficulty"]').setValue('medium')
    await form.get('button').trigger('click')
    await wrapper.get('button[aria-label="Tirar Bot 1"]').trigger('click')

    expect(realtime.last.requests).toEqual([
      { event: 'room:add-bot', payload: { role: 'fugitive', difficulty: 'medium' } },
      { event: 'room:remove-bot', payload: { playerId: 'b1' } },
    ])
  })

  it('o bot sugerido é difícil e fica com o papel que falta', async () => {
    const { wrapper } = await open({
      room: aRoom({
        players: [{ id: 'p1', nickname: 'Ana', role: 'detective', connected: true, bot: null }],
      }),
    })
    const form = wrapper.get('[aria-label="Adicionar bot"]')

    expect(form.get<HTMLSelectElement>('select[name="bot-role"]').element.value).toBe('fugitive')
    expect(form.get<HTMLSelectElement>('select[name="bot-difficulty"]').element.value).toBe('hard')
  })

  it('quem não é anfitrião vê as configurações, mas espera o início', async () => {
    const { wrapper } = await open({
      seat: { ...ANA, playerId: 'p2', nickname: 'Bia' },
      room: aRoom(),
    })

    expect(wrapper.find('[data-testid="start"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="settings"] input').exists()).toBe(false)
    expect(wrapper.find('[aria-label="Adicionar bot"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Aguardando Ana iniciar')
    expect(wrapper.get('[data-testid="settings"]').text()).toContain('Assistente de deduçãoLigado')
    expect(wrapper.get('[data-testid="settings"]').text()).toContain('Tempo por vez60 s')
  })
})
