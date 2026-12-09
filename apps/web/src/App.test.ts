import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory } from 'vue-router'
import App from './App.vue'
import { createAppRouter } from './router'

async function mountAt(path: string) {
  const router = createAppRouter(createMemoryHistory())
  await router.push(path)
  await router.isReady()
  return mount(App, { global: { plugins: [router, createPinia()] } })
}

describe('App', () => {
  it('mostra a tela inicial com o nome do jogo na rota /', async () => {
    const wrapper = await mountAt('/')

    expect(wrapper.get('h1').text()).toBe('Foragido')
  })

  it('em desenvolvimento, a rota /editor abre o editor de mapas', async () => {
    const wrapper = await mountAt('/editor')
    await flushPromises()

    expect(wrapper.find('[data-testid="map-editor"]').exists()).toBe(true)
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

    expect(routes.map((route) => route.path)).toEqual(['/'])
  })
})
