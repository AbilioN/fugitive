import { describe, expect, it } from 'vitest'
import {
  fitToView,
  offsetSegment,
  panBy,
  parallelOffset,
  toMapPoint,
  viewBox,
  zoomAt,
} from './geometry'

const rect = { left: 100, top: 50, width: 800, height: 600 }

describe('Editor de mapas: geometria da tela', () => {
  it('converte um ponto da tela para pixels da imagem do mapa', () => {
    const viewport = { x: 1000, y: 500, scale: 0.5 }

    expect(toMapPoint(viewport, rect, { x: 100, y: 50 })).toEqual({ x: 1000, y: 500 })
    expect(toMapPoint(viewport, rect, { x: 500, y: 350 })).toEqual({ x: 1800, y: 1100 })
  })

  it('o viewBox do SVG mostra a parte do mapa que cabe na tela', () => {
    expect(viewBox({ x: 1000, y: 500, scale: 0.5 }, rect)).toBe('1000 500 1600 1200')
  })

  it('enquadra o mapa inteiro, centralizado', () => {
    const viewport = fitToView({ width: 4000, height: 3000 }, rect)

    expect(viewport.scale).toBeCloseTo(0.2)
    expect(viewport).toMatchObject({ x: 0, y: 0 })
    expect(fitToView({ width: 1600, height: 600 }, rect)).toEqual({ x: 0, y: -300, scale: 0.5 })
  })

  it('o zoom mantém parado o ponto sob o cursor', () => {
    const viewport = { x: 0, y: 0, scale: 1 }
    const focus = { x: 400, y: 300 }

    const zoomed = zoomAt(viewport, focus, 2)

    expect(zoomed.scale).toBe(2)
    expect(toMapPoint(zoomed, rect, { x: 500, y: 350 })).toEqual(focus)
  })

  it('o zoom tem limites', () => {
    expect(zoomAt({ x: 0, y: 0, scale: 1 }, { x: 0, y: 0 }, 1000).scale).toBe(8)
    expect(zoomAt({ x: 0, y: 0, scale: 1 }, { x: 0, y: 0 }, 0.0001).scale).toBe(0.02)
  })

  it('arrastar a tela move o mapa junto com o cursor', () => {
    expect(panBy({ x: 100, y: 100, scale: 0.5 }, 50, -20)).toEqual({ x: 0, y: 140, scale: 0.5 })
  })

  it('conexões paralelas entre as mesmas estações ficam lado a lado, centradas', () => {
    expect([0, 1, 2].map((index) => parallelOffset(index, 3, 10))).toEqual([-10, 0, 10])
    expect(parallelOffset(0, 1, 10)).toBe(0)
  })

  it('desloca um segmento na perpendicular', () => {
    expect(offsetSegment({ x: 0, y: 0 }, { x: 10, y: 0 }, 5)).toEqual([
      { x: 0, y: 5 },
      { x: 10, y: 5 },
    ])
    expect(offsetSegment({ x: 3, y: 3 }, { x: 3, y: 3 }, 5)).toEqual([
      { x: 3, y: 3 },
      { x: 3, y: 3 },
    ])
  })
})
