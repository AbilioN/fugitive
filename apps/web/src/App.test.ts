import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { describe, expect, it } from 'vitest'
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
})
