import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App.vue'
import { mountWithServices } from './testing/mount'

describe('App', () => {
  it('mostra a tela inicial com o nome do jogo na rota /', async () => {
    const { wrapper } = await mountWithServices(App)
    await flushPromises()

    expect(wrapper.get('h1').text()).toBe('Foragido')
    wrapper.unmount()
  })

  it('a rota /sala/:código abre a sala', async () => {
    const { wrapper } = await mountWithServices(App, { path: '/sala/ABC234' })
    await flushPromises()

    expect(wrapper.find('[data-testid="room"]').exists()).toBe(true)
    wrapper.unmount()
  })

  it('em desenvolvimento, a rota /editor abre o editor de mapas', async () => {
    const { wrapper } = await mountWithServices(App, { path: '/editor' })
    await flushPromises()

    expect(wrapper.find('[data-testid="map-editor"]').exists()).toBe(true)
    wrapper.unmount()
  })
})

describe('Build de produção', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('não tem a rota do editor de mapas', async () => {
    vi.stubEnv('DEV', false)
    vi.resetModules()

    const { routes } = await import('./router')

    expect(routes.map((route) => route.path)).toEqual(['/', '/sala/:code'])
  })
})
