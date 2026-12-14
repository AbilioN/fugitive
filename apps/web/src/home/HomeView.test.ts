import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithServices } from '../testing/mount'
import HomeView from './HomeView.vue'

let mounted: VueWrapper | undefined
afterEach(() => {
  mounted?.unmount()
})

async function openHome() {
  const setup = await mountWithServices(HomeView)
  mounted = setup.wrapper
  await flushPromises()
  return setup
}

describe('Tela inicial', () => {
  it('mostra o nome do jogo e os mapas disponíveis para criar a sala', async () => {
    const { wrapper } = await openHome()

    expect(wrapper.get('h1').text()).toBe('Foragido')
    const options = wrapper.findAll('[aria-label="Criar sala"] select option')
    expect(options.map((option) => option.text())).toEqual(['Tiny City', 'Rio de Janeiro'])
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
      settings: { mapId: 'rio-de-janeiro', detectives: 3, police: 1 },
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
