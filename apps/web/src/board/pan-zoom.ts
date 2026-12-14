import {
  fitToView,
  panBy,
  toMapPoint,
  zoomAt,
  type Point,
  type ScreenRect,
  type Viewport,
} from './geometry'

type TwoFingers = readonly [Point, Point]

const KEYBOARD_PAN = 0.1
const KEYBOARD_ZOOM = 1.25

const middle = ([a, b]: TwoFingers): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
const spread = ([a, b]: TwoFingers): number => Math.hypot(b.x - a.x, b.y - a.y)

/**
 * Pinça com dois dedos (coordenadas de tela): a distância entre eles dá o zoom, em torno do ponto
 * do mapa que estava entre os dedos, e o deslocamento do meio arrasta o mapa.
 */
export function pinch(
  viewport: Viewport,
  rect: ScreenRect,
  before: TwoFingers,
  after: TwoFingers,
): Viewport {
  const from = middle(before)
  const to = middle(after)
  const distance = spread(before)
  const factor = distance === 0 ? 1 : spread(after) / distance
  const zoomed = zoomAt(viewport, toMapPoint(viewport, rect, from), factor)
  return panBy(zoomed, to.x - from.x, to.y - from.y)
}

/**
 * Navegação pelo teclado: setas arrastam um décimo da tela, `+`/`-` aproximam e afastam em torno
 * do centro e `0` enquadra o mapa. Devolve `null` para as outras teclas.
 */
export function keyboardViewport(
  key: string,
  viewport: Viewport,
  rect: ScreenRect,
  map: { width: number; height: number },
): Viewport | null {
  const stepX = rect.width * KEYBOARD_PAN
  const stepY = rect.height * KEYBOARD_PAN
  const center = toMapPoint(viewport, rect, {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  })
  switch (key) {
    case 'ArrowRight':
      return panBy(viewport, -stepX, 0)
    case 'ArrowLeft':
      return panBy(viewport, stepX, 0)
    case 'ArrowDown':
      return panBy(viewport, 0, -stepY)
    case 'ArrowUp':
      return panBy(viewport, 0, stepY)
    case '+':
    case '=':
      return zoomAt(viewport, center, KEYBOARD_ZOOM)
    case '-':
    case '_':
      return zoomAt(viewport, center, 1 / KEYBOARD_ZOOM)
    case '0':
      return fitToView(map, rect)
    default:
      return null
  }
}
