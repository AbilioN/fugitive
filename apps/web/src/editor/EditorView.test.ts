import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import EditorView from './EditorView.vue'
import { REPO_MAPS } from './repo-maps'
import { useEditorStore } from './store'

let wrapper: VueWrapper | undefined

beforeEach(() => {
  localStorage.clear()
  // O happy-dom não faz layout: a área do editor finge ter o tamanho do tiny-city (1000×700),
  // então 1 pixel de tela = 1 pixel do mapa.
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    width: 1000,
    height: 700,
  } as DOMRect)
})

afterEach(() => {
  wrapper?.unmount()
  vi.restoreAllMocks()
})

async function openEditor(mapId?: string) {
  const pinia = createPinia()
  wrapper = mount(EditorView, { global: { plugins: [pinia] }, attachTo: document.body })
  if (mapId) {
    await wrapper.get('[data-testid="repo-map-select"]').setValue(mapId)
    await wrapper.get('[data-testid="open-repo-map"]').trigger('click')
  }
  return { wrapper, editor: useEditorStore(pinia) }
}

const press = async (key: string, options: KeyboardEventInit = {}) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { key, ...options }))
  await flushPromises()
}

describe('Editor de mapas: tela', () => {
  it('sem mapa aberto, mostra como abrir ou criar um', async () => {
    const { wrapper } = await openEditor()

    expect(wrapper.find('[data-testid="editor-canvas"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Abrir um mapa')
  })

  it('abre um mapa do repositório e desenha estações, conexões e a imagem de fundo', async () => {
    const { wrapper } = await openEditor('tiny-city')

    expect(wrapper.findAll('[data-testid^="station-"]')).toHaveLength(24)
    expect(wrapper.find('[data-testid="connection-6-20-ferry"]').exists()).toBe(true)
    // O Vite embute imagens pequenas como data: URL; o editor usa a URL que o Vite der.
    const tinyCity = REPO_MAPS.find((repo) => repo.id === 'tiny-city')
    expect(tinyCity?.backgroundUrl).toBeTruthy()
    expect(wrapper.get('[data-testid="canvas-image"]').attributes('href')).toBe(
      tinyCity?.backgroundUrl,
    )
  })

  it('cria estação com a ferramenta de estação (atalho E) e desfaz com Ctrl+Z', async () => {
    const { wrapper, editor } = await openEditor('tiny-city')

    await press('e')
    await wrapper
      .get('[data-testid="canvas-background"]')
      .trigger('pointerdown', { clientX: 950, clientY: 650, button: 0 })
    await wrapper
      .get('[data-testid="canvas-background"]')
      .trigger('pointerup', { clientX: 950, clientY: 650 })

    expect(editor.map?.stations.at(-1)).toEqual({ id: 25, x: 950, y: 650 })
    expect(wrapper.find('[data-testid="station-25"]').exists()).toBe(true)

    await press('z', { ctrlKey: true })
    expect(editor.map?.stations).toHaveLength(24)
    await press('z', { ctrlKey: true, shiftKey: true })
    expect(editor.map?.stations).toHaveLength(25)
  })

  it('liga estações com a ferramenta de conexão e o transporte escolhido na barra', async () => {
    const { wrapper, editor } = await openEditor('tiny-city')

    await wrapper.get('[data-testid="tool-connect"]').trigger('click')
    await wrapper.get('[data-testid="transport-metro"]').trigger('click')
    await wrapper.get('[data-testid="station-1"]').trigger('pointerdown', { button: 0 })
    await wrapper.get('[data-testid="station-8"]').trigger('pointerdown', { button: 0 })

    expect(editor.map?.connections).toContainEqual({ a: 1, b: 8, transport: 'metro' })
    expect(wrapper.find('[data-testid="connection-1-8-metro"]').exists()).toBe(true)
    expect(wrapper.get('[data-testid="transport-metro"]').attributes('aria-pressed')).toBe('true')
  })

  it('arrasta uma estação com a ferramenta de seleção', async () => {
    const { wrapper, editor } = await openEditor('tiny-city')

    await wrapper
      .get('[data-testid="station-1"]')
      .trigger('pointerdown', { clientX: 125, clientY: 125, button: 0 })
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 140, clientY: 160 }))
    window.dispatchEvent(new PointerEvent('pointerup', { clientX: 140, clientY: 160 }))
    await flushPromises()

    expect(editor.map?.stations[0]).toMatchObject({ id: 1, x: 140, y: 160 })
    expect(editor.selected).toBe(1)
  })

  it('a roda do mouse aproxima o mapa em torno do cursor', async () => {
    const { wrapper } = await openEditor('tiny-city')
    const canvas = wrapper.get('[data-testid="editor-canvas"]')
    const before = canvas.attributes('viewBox')

    await canvas.trigger('wheel', { deltaY: -100, clientX: 500, clientY: 350 })

    expect(canvas.attributes('viewBox')).not.toBe(before)
  })

  it('arrastar o fundo com a ferramenta de seleção move a vista', async () => {
    const { wrapper } = await openEditor('tiny-city')
    const canvas = wrapper.get('[data-testid="editor-canvas"]')

    await wrapper
      .get('[data-testid="canvas-background"]')
      .trigger('pointerdown', { clientX: 500, clientY: 300, button: 0 })
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 400, clientY: 300 }))
    window.dispatchEvent(new PointerEvent('pointerup', { clientX: 400, clientY: 300 }))
    await flushPromises()

    expect(canvas.attributes('viewBox')).toBe('100 0 1000 700')
  })

  it('o inspetor edita número, nome e início da estação selecionada', async () => {
    const { wrapper, editor } = await openEditor('tiny-city')
    await wrapper.get('[data-testid="station-2"]').trigger('pointerdown', { button: 0 })
    window.dispatchEvent(new PointerEvent('pointerup'))
    await flushPromises()

    // Nome e número são gravados ao confirmar o campo (change), não a cada tecla.
    const confirm = async (testId: string, value: string) => {
      const input = wrapper.get(`[data-testid="${testId}"]`)
      await input.setValue(value)
      await input.trigger('change')
    }
    await confirm('station-label', 'Mercado')
    await wrapper.get('[data-testid="station-start"]').setValue(true)
    await confirm('station-number', '3')
    expect(wrapper.get('[role="alert"]').text()).toContain('Já existe')
    await confirm('station-number', '30')

    expect(editor.selectedStation).toMatchObject({ id: 30, label: 'Mercado' })
    expect(editor.map?.startStations).toContain(30)
    expect(wrapper.get('[data-testid="station-inspector"]').text()).toContain('Táxi até 1')

    await wrapper.get('[data-testid="remove-connection-1-30-taxi"]').trigger('click')
    expect(editor.map?.connections).not.toContainEqual({ a: 1, b: 30, transport: 'taxi' })
    await wrapper.get('[data-testid="delete-station"]').trigger('click')
    expect(editor.map?.stations.map((station) => station.id)).not.toContain(30)
  })

  it('Delete apaga a estação selecionada e Esc limpa os destaques', async () => {
    const { wrapper, editor } = await openEditor('tiny-city')
    await wrapper.get('[data-testid="station-5"]').trigger('pointerdown', { button: 0 })
    window.dispatchEvent(new PointerEvent('pointerup'))
    editor.highlight([1])

    await press('Delete')
    await press('Escape')

    expect(editor.map?.stations.map((station) => station.id)).not.toContain(5)
    expect(editor.highlighted).toEqual([])
  })

  it('o painel de validação lista erros e avisos e destaca as estações de um problema', async () => {
    const { wrapper, editor } = await openEditor('tiny-city')
    const panel = () => wrapper.get('[data-testid="validation-panel"]')

    expect(panel().text()).toContain('Nenhum erro')
    expect(panel().text()).toContain('24 estações')

    await wrapper.get('[data-testid="tool-delete"]').trigger('click')
    await wrapper.get('[data-testid="station-23"]').trigger('pointerdown', { button: 0 })
    await panel().get('[data-testid="issue-station-without-taxi"]').trigger('click')

    // A 23 também era estação de início: sem ela, sobram 17.
    expect(panel().text()).toContain('2 erros')
    expect(editor.highlighted).toEqual([24])
    expect(wrapper.get('[data-testid="station-24"]').classes()).toContain('highlighted')
  })

  it('exporta o map.json: baixa o arquivo ou copia o JSON', async () => {
    const { wrapper, editor } = await openEditor('tiny-city')
    const createObjectURL = vi.fn(() => 'blob:map')
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }))
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    const writeText = vi.fn(() => Promise.resolve())
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })

    await wrapper.get('[data-testid="download-json"]').trigger('click')
    await wrapper.get('[data-testid="copy-json"]').trigger('click')
    await flushPromises()

    expect(createObjectURL).toHaveBeenCalledOnce()
    expect(click).toHaveBeenCalledOnce()
    expect(writeText).toHaveBeenCalledWith(editor.exportJson())
    expect(wrapper.text()).toContain('JSON copiado')
    vi.unstubAllGlobals()
  })

  it('cria um mapa novo pelo formulário', async () => {
    const { wrapper, editor } = await openEditor()

    await wrapper.get('[data-testid="new-map-id"]').setValue('niteroi')
    await wrapper.get('[data-testid="new-map-name"]').setValue('Niterói')
    await wrapper.get('[data-testid="new-map-width"]').setValue('2000')
    await wrapper.get('[data-testid="new-map-height"]').setValue('1500')
    await wrapper.get('[data-testid="new-map-form"]').trigger('submit')

    expect(editor.map).toMatchObject({
      id: 'niteroi',
      name: 'Niterói',
      background: { file: 'background.svg', width: 2000, height: 1500 },
    })
  })

  it('importa um map.json de arquivo e avisa quando ele não serve', async () => {
    const { wrapper, editor } = await openEditor()
    const input = wrapper.get('[data-testid="import-json"]')
    const choose = async (content: string) => {
      Object.defineProperty(input.element, 'files', {
        value: [new File([content], 'map.json', { type: 'application/json' })],
        configurable: true,
      })
      await input.trigger('change')
      await flushPromises()
    }

    await choose('{ quebrado')
    expect(wrapper.text()).toContain('não é um JSON válido')

    await choose('{"id": "sem-o-resto"}')
    expect(wrapper.text()).toContain('não segue o formato')

    await choose(
      JSON.stringify({
        id: 'mini',
        name: 'Mini',
        version: 1,
        background: { file: 'fundo.png', width: 10, height: 10 },
        transports: [
          { id: 'taxi', label: 'Táxi', ticket: 'taxi', color: '#4C9BE8', specialOnly: false },
        ],
        stations: [{ id: 1, x: 1, y: 1 }],
        connections: [],
        startStations: [],
      }),
    )
    expect(editor.map?.id).toBe('mini')
  })

  it('usa uma imagem de fundo escolhida do computador', async () => {
    const { wrapper } = await openEditor('tiny-city')
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:fundo') }))
    const input = wrapper.get('[data-testid="import-background"]')
    Object.defineProperty(input.element, 'files', {
      value: [new File(['<svg/>'], 'fundo.svg', { type: 'image/svg+xml' })],
      configurable: true,
    })

    await input.trigger('change')

    expect(wrapper.get('[data-testid="canvas-image"]').attributes('href')).toBe('blob:fundo')
    vi.unstubAllGlobals()
  })

  it('recupera o trabalho salvo no navegador ao abrir o editor', async () => {
    const first = await openEditor('tiny-city')
    await first.wrapper.get('[data-testid="tool-delete"]').trigger('click')
    await first.wrapper.get('[data-testid="station-24"]').trigger('pointerdown', { button: 0 })
    first.wrapper.unmount()

    const { editor } = await openEditor()

    expect(editor.map?.id).toBe('tiny-city')
    expect(editor.map?.stations).toHaveLength(23)
  })
})
