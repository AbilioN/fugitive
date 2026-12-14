/** Um ponto em pixels da imagem do mapa (ou da tela, conforme o contexto). */
export interface Point {
  readonly x: number
  readonly y: number
}

/**
 * Janela sobre o mapa, no editor e no tabuleiro: `x`/`y` é o ponto do mapa no canto superior
 * esquerdo da tela e `scale` quantos pixels de tela vale um pixel da imagem. Tudo aqui é
 * matemática pura, testável sem navegador.
 */
export interface Viewport {
  readonly x: number
  readonly y: number
  readonly scale: number
}

export interface ScreenRect {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

export const ZOOM_LIMITS = { min: 0.02, max: 8 } as const

export function toMapPoint(viewport: Viewport, rect: ScreenRect, client: Point): Point {
  return {
    x: viewport.x + (client.x - rect.left) / viewport.scale,
    y: viewport.y + (client.y - rect.top) / viewport.scale,
  }
}

export function viewBox({ x, y, scale }: Viewport, rect: ScreenRect): string {
  return `${x} ${y} ${rect.width / scale} ${rect.height / scale}`
}

/** Mostra o mapa inteiro, centralizado na tela. */
export function fitToView(map: { width: number; height: number }, rect: ScreenRect): Viewport {
  const scale = Math.min(rect.width / map.width, rect.height / map.height)
  return {
    x: (map.width - rect.width / scale) / 2,
    y: (map.height - rect.height / scale) / 2,
    scale,
  }
}

/** Aproxima ou afasta mantendo `focus` (em coordenadas do mapa) parado sob o cursor. */
export function zoomAt(viewport: Viewport, focus: Point, factor: number): Viewport {
  const scale = Math.min(ZOOM_LIMITS.max, Math.max(ZOOM_LIMITS.min, viewport.scale * factor))
  const keep = viewport.scale / scale
  return {
    x: focus.x - (focus.x - viewport.x) * keep,
    y: focus.y - (focus.y - viewport.y) * keep,
    scale,
  }
}

/** Arrastar a tela por (dx, dy) pixels de tela. */
export function panBy(viewport: Viewport, dx: number, dy: number): Viewport {
  return { ...viewport, x: viewport.x - dx / viewport.scale, y: viewport.y - dy / viewport.scale }
}

/** Deslocamento da i-ésima de `count` conexões paralelas, centradas em torno de zero. */
export function parallelOffset(index: number, count: number, gap: number): number {
  return (index - (count - 1) / 2) * gap
}

/** O segmento a→b deslocado `offset` na perpendicular (à esquerda de quem vai de a para b). */
export function offsetSegment(a: Point, b: Point, offset: number): [Point, Point] {
  const length = Math.hypot(b.x - a.x, b.y - a.y)
  if (length === 0) return [a, b]
  const nx = (-(b.y - a.y) / length) * offset
  const ny = ((b.x - a.x) / length) * offset
  return [
    { x: a.x + nx, y: a.y + ny },
    { x: b.x + nx, y: b.y + ny },
  ]
}
