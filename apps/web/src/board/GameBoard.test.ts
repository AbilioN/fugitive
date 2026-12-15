import type { GameState } from '@foragido/contracts'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useRoomStore } from '../stores/room'
import { ANA, BIA, openRoom } from '../testing/room'
import {
  aDetectiveView,
  aFugitiveView,
  aPlayingRoom,
  detectiveState,
  fugitiveState,
} from '../testing/views'

let mounted: VueWrapper | undefined
beforeEach(() => {
  // O happy-dom não faz layout: o tabuleiro finge ter 1000×700 pixels, o tamanho do tiny-city.
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    width: 1000,
    height: 700,
  } as DOMRect)
})
afterEach(() => {
  mounted?.unmount()
  vi.restoreAllMocks()
})

async function play(seat: typeof ANA, game: GameState) {
  const setup = await openRoom({ seat, room: aPlayingRoom(), game })
  mounted = setup.wrapper
  await flushPromises()
  return setup
}

const reachable = (wrapper: VueWrapper) =>
  wrapper
    .findAll('[data-reachable="true"]')
    .map((station) => Number(station.attributes('data-station')))

describe('Tabuleiro: o mapa', () => {
  it('desenha as estações, as conexões e o fundo da cidade', async () => {
    const { wrapper } = await play(ANA, detectiveState())

    expect(wrapper.findAll('[data-testid^="station-"]')).toHaveLength(24)
    expect(wrapper.findAll('[data-testid^="connection-"]').length).toBeGreaterThan(20)
    expect(wrapper.get('[data-testid="board-image"]').attributes('href')).toBe(
      '/maps/tiny-city/background',
    )
    expect(wrapper.get('[data-testid="station-1"]').attributes('aria-label')).toContain('Farol')
  })

  it('o crédito dos dados da cidade aparece no canto do tabuleiro (ADR-0010)', async () => {
    const { wrapper, pinia } = await play(ANA, detectiveState())
    expect(wrapper.find('[data-testid="board-credit"]').exists()).toBe(false)

    const store = useRoomStore(pinia)
    const city = store.city
    if (!city) throw new Error('a cidade deveria estar carregada')
    store.city = { ...city, map: { ...city.map, attribution: 'Bairros: Prefeitura (ODbL)' } }
    await flushPromises()

    expect(wrapper.get('[data-testid="board-credit"]').text()).toBe('Bairros: Prefeitura (ODbL)')
  })

  it('a escala do desenho do mapa muda o tamanho das estações (ADR-0010)', async () => {
    const { wrapper, pinia } = await play(ANA, detectiveState())
    const radius = () => Number(wrapper.get('[data-testid="station-1"]').attributes('r'))
    const normal = radius()

    const store = useRoomStore(pinia)
    const city = store.city
    if (!city) throw new Error('a cidade deveria estar carregada')
    store.city = { ...city, map: { ...city.map, drawingScale: 0.5 } }
    await flushPromises()

    expect(radius()).toBeCloseTo(normal / 2)
  })

  it('as peças perseguidoras ficam nas suas estações, com nome curto', async () => {
    const { wrapper } = await play(ANA, detectiveState())

    const piece = wrapper.get('[data-testid="piece-detective-1"]')
    expect(piece.attributes('data-station')).toBe('9')
    expect(piece.get('text').text()).toBe('D1')
    expect(piece.get('title').text()).toBe('Detetive 1')
  })

  it('o fugitivo vê a própria posição; os detetives não', async () => {
    const fugitive = await play(BIA, fugitiveState())
    expect(fugitive.wrapper.get('[data-testid="fugitive-marker"]').attributes('data-station')).toBe(
      '1',
    )
    fugitive.wrapper.unmount()

    const detective = await play(ANA, detectiveState())
    expect(detective.wrapper.find('[data-testid="fugitive-marker"]').exists()).toBe(false)
    expect(detective.wrapper.find('[data-testid="reveal-marker"]').exists()).toBe(false)
  })

  it('depois de uma aparição, os detetives veem onde o fugitivo foi visto e em que rodada', async () => {
    const view = aDetectiveView({
      round: 3,
      log: [
        { round: 1, ticket: 'taxi', revealedAt: null },
        { round: 2, ticket: 'bus', revealedAt: null },
        { round: 3, ticket: 'taxi', revealedAt: 7 },
      ],
      fugitive: { ...aDetectiveView().fugitive, lastRevealed: 7 },
    })
    const { wrapper } = await play(ANA, detectiveState(view))

    const marker = wrapper.get('[data-testid="reveal-marker"]')
    expect(marker.attributes('data-station')).toBe('7')
    expect(marker.text()).toContain('3')
  })

  it('no fim, o trajeto real do fugitivo aparece no mapa', async () => {
    const view = aDetectiveView({
      status: 'ended',
      turn: null,
      result: { winner: 'detectives', reason: 'captured' },
      fugitive: {
        ...aDetectiveView().fugitive,
        path: [
          { round: 0, station: 1 },
          { round: 1, station: 2 },
          { round: 2, station: 8 },
        ],
      },
    })
    const { wrapper } = await play(ANA, detectiveState(view))

    expect(
      wrapper.get('[data-testid="fugitive-path"]').attributes('points')?.split(' '),
    ).toHaveLength(3)
  })
})

describe('Tabuleiro: assistente de dedução', () => {
  const possible = (wrapper: VueWrapper) =>
    wrapper.findAll('[data-possible="true"]').map((halo) => Number(halo.attributes('data-station')))

  it('os detetives veem, no mapa, as estações onde o fugitivo pode estar', async () => {
    const view = aDetectiveView({ possible: [3, 7, 8] })
    const { wrapper } = await play(ANA, detectiveState(view))

    expect(possible(wrapper)).toEqual([3, 7, 8])
    expect(wrapper.get('[data-testid="possible-count"]').text()).toContain(
      'Pode estar em 3 estações',
    )
  })

  it('o fugitivo vê o que os detetives conseguem deduzir dele', async () => {
    const view = aFugitiveView({ possible: [1, 3] })
    const { wrapper } = await play(BIA, fugitiveState(view))

    expect(possible(wrapper)).toEqual([1, 3])
    expect(wrapper.get('[data-testid="possible-count"]').text()).toContain(
      'Para os detetives, você pode estar em 2 estações',
    )
  })

  it('o botão oculta e mostra as posições possíveis', async () => {
    const { wrapper } = await play(ANA, detectiveState(aDetectiveView({ possible: [3, 7] })))

    await wrapper.get('button[aria-label="Ocultar as posições possíveis"]').trigger('click')
    expect(possible(wrapper)).toEqual([])
    expect(wrapper.get('[data-testid="possible-count"]').text()).toContain('2 estações')

    await wrapper.get('button[aria-label="Mostrar as posições possíveis"]').trigger('click')
    expect(possible(wrapper)).toEqual([3, 7])
  })

  it('sem o assistente, não há halo nem contagem', async () => {
    const { wrapper } = await play(ANA, detectiveState(aDetectiveView({ possible: null })))

    expect(possible(wrapper)).toEqual([])
    expect(wrapper.find('[data-testid="possible-count"]').exists()).toBe(false)
  })

  it('no fim da partida, o halo dá lugar ao trajeto real', async () => {
    const view = aDetectiveView({
      status: 'ended',
      turn: null,
      possible: [2],
      result: { winner: 'detectives', reason: 'captured' },
    })
    const { wrapper } = await play(ANA, detectiveState(view))

    expect(possible(wrapper)).toEqual([])
    expect(wrapper.find('[data-testid="possible-count"]').exists()).toBe(false)
  })
})

describe('Tabuleiro: acessibilidade', () => {
  it('as estações alcançáveis são botões; as outras, imagens com o nome', async () => {
    const { wrapper } = await play(BIA, fugitiveState())

    expect(wrapper.get('[data-testid="station-2"]').attributes('role')).toBe('button')
    const other = wrapper.get('[data-testid="station-5"]')
    expect(other.attributes('role')).toBe('img')
    expect(other.attributes('aria-label')).toBe('Estação 5')
  })

  it('a legenda mostra cada transporte com a amostra da linha e o bilhete', async () => {
    const { wrapper } = await play(ANA, detectiveState())

    const items = wrapper.findAll('[data-testid="legend"] li')
    expect(items).toHaveLength(4)
    expect(items[0]?.text()).toContain('Táxi')
    expect(items[0]?.text()).toContain('bilhete de táxi')
    expect(items[3]?.text()).toContain('Balsa')
    expect(items[3]?.text()).toContain('só com o bilhete preto')
    expect(items[0]?.find('svg line').attributes('stroke')).toBe('#4C9BE8')
  })
})

describe('Tabuleiro: o lance', () => {
  it('na vez do jogador, as estações alcançáveis acendem nas cores dos transportes', async () => {
    const { wrapper } = await play(BIA, fugitiveState())

    expect(reachable(wrapper)).toEqual([2, 3, 7])
    const rings = wrapper
      .findAll('[data-testid="reach-3"] circle')
      .map((ring) => ring.attributes('stroke'))
    expect(rings).toContain('#E8833A')
  })

  it('fora da vez, nada acende', async () => {
    const { wrapper } = await play(ANA, detectiveState())

    expect(reachable(wrapper)).toEqual([])
  })

  it('tocar numa estação acesa abre a escolha do bilhete, e o bilhete envia o lance', async () => {
    const { wrapper, realtime } = await play(BIA, fugitiveState())

    await wrapper.get('[data-testid="station-2"]').trigger('click')
    const menu = wrapper.get('[role="dialog"][aria-label="Escolha o bilhete"]')
    expect(menu.findAll('[data-ticket]').map((option) => option.attributes('data-ticket'))).toEqual(
      ['taxi', 'black'],
    )
    await menu.get('[data-ticket="taxi"]').trigger('click')
    await flushPromises()

    expect(realtime.last.requests).toEqual([
      { event: 'game:move', payload: { type: 'MoveFugitive', move: { to: 2, ticket: 'taxi' } } },
    ])
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
  })

  it('pelo teclado: Enter numa estação acesa escolhe, Esc cancela', async () => {
    const { wrapper } = await play(BIA, fugitiveState())

    await wrapper.get('[data-testid="station-7"]').trigger('keydown', { key: 'Enter' })
    expect(wrapper.find('[role="dialog"]').exists()).toBe(true)
    await wrapper.get('[data-testid="board"]').trigger('keydown', { key: 'Escape' })

    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
  })

  it('o detetive da vez joga com a peça dele', async () => {
    const turn = { actor: 'detective', pieceId: 'detective-2' } as const
    const { wrapper, realtime } = await play(ANA, detectiveState(aDetectiveView({ turn })))

    expect(reachable(wrapper)).toEqual([6, 11, 18])
    await wrapper.get('[data-testid="station-11"]').trigger('click')
    await wrapper.get('[data-ticket="taxi"]').trigger('click')
    await flushPromises()

    expect(realtime.last.requests[0]?.payload).toEqual({
      type: 'MoveDetective',
      detectiveId: 'detective-2',
      move: { to: 11, ticket: 'taxi' },
    })
  })
})

describe('Tabuleiro: pan e zoom', () => {
  it('a roda do mouse e o teclado mudam o enquadramento', async () => {
    const { wrapper } = await play(ANA, detectiveState())
    const svg = wrapper.get('[data-testid="board"] svg')
    const initial = svg.attributes('viewBox')

    await svg.trigger('wheel', { deltaY: -100, clientX: 500, clientY: 350 })
    const zoomed = svg.attributes('viewBox')
    expect(zoomed).not.toBe(initial)

    await wrapper.get('[data-testid="board"]').trigger('keydown', { key: 'ArrowRight' })
    expect(svg.attributes('viewBox')).not.toBe(zoomed)

    await wrapper.get('[data-testid="board"]').trigger('keydown', { key: '0' })
    expect(svg.attributes('viewBox')).toBe(initial)
  })

  it('o botão Enquadrar volta o mapa inteiro para a tela', async () => {
    const { wrapper } = await play(ANA, detectiveState())
    const svg = wrapper.get('[data-testid="board"] svg')
    const initial = svg.attributes('viewBox')
    await svg.trigger('wheel', { deltaY: -100, clientX: 500, clientY: 350 })
    expect(svg.attributes('viewBox')).not.toBe(initial)

    await wrapper.get('button[data-testid="board-fit"]').trigger('click')

    expect(svg.attributes('viewBox')).toBe(initial)
  })

  it('arrastar o fundo move o mapa', async () => {
    const { wrapper } = await play(ANA, detectiveState())
    const svg = wrapper.get('[data-testid="board"] svg')
    const initial = svg.attributes('viewBox')

    await wrapper.get('[data-testid="board-paper"]').trigger('pointerdown', {
      button: 0,
      pointerId: 1,
      clientX: 100,
      clientY: 100,
    })
    window.dispatchEvent(
      new PointerEvent('pointermove', { pointerId: 1, clientX: 160, clientY: 130 }),
    )
    window.dispatchEvent(
      new PointerEvent('pointerup', { pointerId: 1, clientX: 160, clientY: 130 }),
    )
    await flushPromises()

    expect(svg.attributes('viewBox')).not.toBe(initial)
  })

  it('dois dedos fazem pinça', async () => {
    const { wrapper } = await play(ANA, detectiveState())
    const svg = wrapper.get('[data-testid="board"] svg')
    const paper = wrapper.get('[data-testid="board-paper"]')
    const initial = svg.attributes('viewBox')

    await paper.trigger('pointerdown', { button: 0, pointerId: 1, clientX: 400, clientY: 300 })
    await paper.trigger('pointerdown', { button: 0, pointerId: 2, clientX: 600, clientY: 300 })
    window.dispatchEvent(
      new PointerEvent('pointermove', { pointerId: 2, clientX: 800, clientY: 300 }),
    )
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 2 }))
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1 }))
    await flushPromises()

    const [, , width] = (svg.attributes('viewBox') ?? '').split(' ').map(Number)
    const [, , initialWidth] = (initial ?? '').split(' ').map(Number)
    expect(width).toBeLessThan(initialWidth ?? 0)
  })
})
