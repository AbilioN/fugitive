import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithServices } from '../testing/mount'
import { MAPS } from '../testing/services'
import HomeView from './HomeView.vue'

let mounted: VueWrapper | undefined
afterEach(() => {
  mounted?.unmount()
})

async function openHome(options: Parameters<typeof mountWithServices>[1] = {}) {
  const setup = await mountWithServices(HomeView, options)
  mounted = setup.wrapper
  await flushPromises()
  return setup
}

describe('Tela inicial', () => {
  it('mostra o nome do jogo e os mapas disponíveis para criar a sala', async () => {
    const { wrapper } = await openHome()

    expect(wrapper.get('h1').text()).toBe('Foragido')
    const options = wrapper.findAll('[aria-label="Criar sala"] select option')
    expect(options.map((option) => option.text())).toEqual([
      'Tiny City · 24 estações',
      'Rio de Janeiro · 72 estações · 3–4 detetives',
      'Rio: Centro e Zona Sul · 45 estações · 2 detetives',
    ])
  })

  it('o mapa acompanha o número de detetives, e escolher outro mapa à mão não muda os detetives', async () => {
    const { wrapper, api } = await openHome({
      prepare: ({ api }) => {
        api.listMaps.mockResolvedValue({ ok: true, value: MAPS.slice(1) })
      },
    })
    const form = wrapper.get('[aria-label="Criar sala"]')
    const map = () => (form.get('select[name="map"]').element as HTMLSelectElement).value

    expect(map()).toBe('rio-centro-sul')
    await form.get('input[name="detectives"]').setValue('4')
    expect(map()).toBe('rio-de-janeiro')

    await form.get('select[name="map"]').setValue('rio-centro-sul')
    await form.get('input[name="nickname"]').setValue('Ana')
    await form.trigger('submit')
    await flushPromises()

    expect(api.createRoom).toHaveBeenCalledWith({
      nickname: 'Ana',
      settings: expect.objectContaining({ mapId: 'rio-centro-sul', detectives: 4 }) as unknown,
    })
  })

  it('criar a sala guarda a vaga e leva para a página da sala', async () => {
    const { wrapper, api, router } = await openHome()
    const form = wrapper.get('[aria-label="Criar sala"]')

    await form.get('input[name="nickname"]').setValue('Ana')
    await form.get('select[name="map"]').setValue('rio-de-janeiro')
    await form.get('input[name="detectives"]').setValue('3')
    await form.get('input[name="police"]').setValue('1')
    await form.trigger('submit')
    await flushPromises()

    expect(api.createRoom).toHaveBeenCalledWith({
      nickname: 'Ana',
      settings: {
        mapId: 'rio-de-janeiro',
        detectives: 3,
        police: 1,
        deduction: true,
        turnSeconds: 60,
      },
    })
    await vi.waitFor(() => {
      expect(router.currentRoute.value.fullPath).toBe('/sala/ABC234')
    })
  })

  it('uma recusa ao criar a sala aparece no formulário', async () => {
    const { wrapper, api, router } = await openHome()
    api.createRoom.mockResolvedValueOnce({ ok: false, error: { code: 'invalid-nickname' } })

    await wrapper.get('[aria-label="Criar sala"]').trigger('submit')
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toContain('apelido')
    expect(router.currentRoute.value.fullPath).toBe('/')
  })

  it('sem servidor, avisa que não deu para carregar os mapas', async () => {
    const { wrapper } = await mountWithServices(HomeView, {
      prepare: ({ api }) => {
        api.listMaps.mockResolvedValue({ ok: false, error: { code: 'network' } })
      },
    })
    mounted = wrapper
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toMatch(/conexão/)
  })

  it('entrar por código leva para a página da sala, em maiúsculas', async () => {
    const { wrapper, router } = await openHome()
    const form = wrapper.get('[aria-label="Entrar numa sala"]')

    await form.get('input[name="code"]').setValue(' abc234 ')
    await form.trigger('submit')

    await vi.waitFor(() => {
      expect(router.currentRoute.value.fullPath).toBe('/sala/ABC234')
    })
  })
})

describe('Tela inicial: partida rápida (desenvolvimento)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllEnvs()
  })

  async function quickMatchButton(wrapper: VueWrapper) {
    await vi.waitFor(() => {
      expect(wrapper.find('[data-testid="quick-match"]').exists()).toBe(true)
    })
    return wrapper.get('[data-testid="quick-match"]')
  }

  it('monta a partida com o mapa e as peças do formulário, abre a aba do fugitivo e leva esta aba à sala', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    const { wrapper, api, router } = await openHome()
    const form = wrapper.get('[aria-label="Criar sala"]')
    await form.get('select[name="map"]').setValue('rio-de-janeiro')
    await form.get('input[name="detectives"]').setValue('3')

    await (await quickMatchButton(wrapper)).trigger('click')
    await flushPromises()

    expect(api.createRoom).toHaveBeenCalledWith({
      nickname: 'Ana',
      settings: {
        mapId: 'rio-de-janeiro',
        detectives: 3,
        police: 0,
        deduction: true,
        turnSeconds: 60,
      },
    })
    expect(open).toHaveBeenCalledWith('/sala/ABC234?retomar=1', '_blank', 'noopener')
    await vi.waitFor(() => {
      expect(router.currentRoute.value.fullPath).toBe('/sala/ABC234')
    })
  })

  it('uma recusa na partida rápida aparece na tela, e nenhuma aba abre', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    const { wrapper, api, router } = await openHome()
    api.createRoom.mockResolvedValueOnce({ ok: false, error: { code: 'map-not-found' } })

    await (await quickMatchButton(wrapper)).trigger('click')
    await flushPromises()

    expect(wrapper.get('[role="alert"]').text()).toMatch(/mapa/i)
    expect(open).not.toHaveBeenCalled()
    expect(router.currentRoute.value.fullPath).toBe('/')
  })

  it('contra o bot fugitivo: monta a partida com a dificuldade escolhida e leva esta aba à sala', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    const { wrapper, realtime, router } = await openHome()
    await quickMatchButton(wrapper)

    await wrapper.get('select[name="bot-difficulty"]').setValue('easy')
    await wrapper.get('[data-testid="quick-match-bot-fugitive"]').trigger('click')
    await flushPromises()

    expect(realtime.last.requests).toContainEqual({
      event: 'room:add-bot',
      payload: { role: 'fugitive', difficulty: 'easy' },
    })
    expect(open).not.toHaveBeenCalled()
    await vi.waitFor(() => {
      expect(router.currentRoute.value.fullPath).toBe('/sala/ABC234')
    })
  })

  it('contra bots detetives: o jogador é o fugitivo, e os bots já começam difíceis', async () => {
    const { wrapper, realtime } = await openHome()
    await quickMatchButton(wrapper)

    expect(wrapper.get('[data-testid="quick-match-bot-detectives"]').text()).toBe(
      'Contra bots detetives',
    )
    await wrapper.get('[data-testid="quick-match-bot-detectives"]').trigger('click')
    await flushPromises()

    expect(realtime.last.requests).toEqual([
      { event: 'room:choose-role', payload: { role: 'fugitive' } },
      { event: 'room:add-bot', payload: { role: 'detective', difficulty: 'hard' } },
      { event: 'room:start', payload: {} },
    ])
  })

  it('no build de produção, não existe', async () => {
    vi.stubEnv('DEV', false)

    const { wrapper } = await openHome()
    await flushPromises()

    expect(wrapper.find('[data-testid="quick-match"]').exists()).toBe(false)
  })
})
