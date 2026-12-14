import { mount, type ComponentMountingOptions } from '@vue/test-utils'
import type { Component } from 'vue'
import { createMemoryHistory, type Router } from 'vue-router'
import { createAppRouter } from '../router'
import { SERVICES } from '../services'
import { installServices } from './services'

/**
 * Monta um componente com Pinia, os serviços falsos e um roteador em memória já em `path`.
 * Devolve também os fakes, para o teste comandar o "servidor".
 */
export async function mountWithServices(
  component: Component,
  {
    path = '/',
    options = {},
    prepare,
  }: {
    path?: string
    options?: ComponentMountingOptions<Component>
    /** Ajusta os fakes antes de montar (ex.: uma resposta de erro). */
    prepare?: (setup: ReturnType<typeof installServices>) => void
  } = {},
) {
  const setup = installServices()
  prepare?.(setup)
  const router: Router = createAppRouter(createMemoryHistory())
  await router.push(path)
  await router.isReady()
  const wrapper = mount(component, {
    attachTo: document.body,
    ...options,
    global: {
      plugins: [setup.pinia, router],
      provide: { [SERVICES]: setup.services },
      ...options.global,
    },
  })
  return { ...setup, router, wrapper }
}
