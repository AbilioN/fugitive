import { describe, expect, it } from 'vitest'
import { fitToView, toMapPoint, type Viewport } from './geometry'
import { keyboardViewport, pinch } from './pan-zoom'

const rect = { left: 0, top: 0, width: 800, height: 600 }
const map = { width: 4000, height: 3000 }
const viewport: Viewport = { x: 1000, y: 500, scale: 0.5 }

describe('Pan e zoom por toque (pinça)', () => {
  it('afastar os dedos aproxima, mantendo parado o ponto do mapa entre eles', () => {
    const before = [
      { x: 300, y: 300 },
      { x: 500, y: 300 },
    ] as const
    const after = [
      { x: 200, y: 300 },
      { x: 600, y: 300 },
    ] as const

    const zoomed = pinch(viewport, rect, before, after)

    expect(zoomed.scale).toBeCloseTo(1)
    const middle = { x: 400, y: 300 }
    expect(toMapPoint(zoomed, rect, middle)).toEqual(toMapPoint(viewport, rect, middle))
  })

  it('mover os dois dedos juntos arrasta o mapa', () => {
    const before = [
      { x: 300, y: 300 },
      { x: 500, y: 300 },
    ] as const
    const after = [
      { x: 350, y: 280 },
      { x: 550, y: 280 },
    ] as const

    expect(pinch(viewport, rect, before, after)).toEqual({ x: 900, y: 540, scale: 0.5 })
  })

  it('dedos no mesmo ponto não fazem zoom (sem divisão por zero)', () => {
    const same = [
      { x: 300, y: 300 },
      { x: 300, y: 300 },
    ] as const

    expect(pinch(viewport, rect, same, same)).toEqual(viewport)
  })
})

describe('Pan e zoom pelo teclado', () => {
  it('as setas arrastam a janela um décimo da tela na direção da seta', () => {
    expect(keyboardViewport('ArrowRight', viewport, rect, map)).toEqual({ ...viewport, x: 1160 })
    expect(keyboardViewport('ArrowLeft', viewport, rect, map)).toEqual({ ...viewport, x: 840 })
    expect(keyboardViewport('ArrowDown', viewport, rect, map)).toEqual({ ...viewport, y: 620 })
    expect(keyboardViewport('ArrowUp', viewport, rect, map)).toEqual({ ...viewport, y: 380 })
  })

  it('+ e - aproximam e afastam em torno do centro da tela', () => {
    const center = { x: 400, y: 300 }
    const closer = keyboardViewport('+', viewport, rect, map)
    const farther = keyboardViewport('-', viewport, rect, map)

    expect(closer?.scale).toBeGreaterThan(viewport.scale)
    expect(farther?.scale).toBeLessThan(viewport.scale)
    expect(closer && toMapPoint(closer, rect, center)).toEqual(toMapPoint(viewport, rect, center))
    expect(keyboardViewport('=', viewport, rect, map)).toEqual(closer)
  })

  it('0 enquadra o mapa inteiro', () => {
    expect(keyboardViewport('0', viewport, rect, map)).toEqual(fitToView(map, rect))
  })

  it('outras teclas não mexem no mapa', () => {
    expect(keyboardViewport('a', viewport, rect, map)).toBeNull()
    expect(keyboardViewport('Enter', viewport, rect, map)).toBeNull()
  })
})
