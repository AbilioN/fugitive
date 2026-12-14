import { computed, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import {
  fitToView,
  panBy,
  toMapPoint,
  viewBox,
  zoomAt,
  type Point,
  type ScreenRect,
  type Viewport,
} from './geometry'
import { keyboardViewport, pinch } from './pan-zoom'

const WHEEL_ZOOM = 1.2

/**
 * Pan e zoom de um SVG sobre um mapa: arrastar e roda do mouse, um ou dois dedos (pinça) e
 * teclado. A matemática fica em `geometry.ts` e `pan-zoom.ts`; aqui só se ligam os eventos.
 */
export function usePanZoom(
  element: Ref<Element | null>,
  size: Ref<{ width: number; height: number }>,
) {
  const viewport = ref<Viewport>({ x: 0, y: 0, scale: 1 })
  const rect = ref<ScreenRect>({ left: 0, top: 0, width: 1000, height: 700 })
  const box = computed(() => viewBox(viewport.value, rect.value))
  /** Dedos (ou o mouse) pressionados sobre o fundo do mapa, em coordenadas de tela. */
  const pointers = new Map<number, Point>()

  const client = (event: PointerEvent | WheelEvent): Point => ({
    x: event.clientX,
    y: event.clientY,
  })

  function measure(): ScreenRect {
    const bounds = element.value?.getBoundingClientRect()
    if (!bounds || bounds.width === 0 || bounds.height === 0) return rect.value
    return { left: bounds.left, top: bounds.top, width: bounds.width, height: bounds.height }
  }

  function fit(): void {
    rect.value = measure()
    viewport.value = fitToView(size.value, rect.value)
  }

  function onWheel(event: WheelEvent): void {
    rect.value = measure()
    const focus = toMapPoint(viewport.value, rect.value, client(event))
    viewport.value = zoomAt(viewport.value, focus, event.deltaY < 0 ? WHEEL_ZOOM : 1 / WHEEL_ZOOM)
  }

  function onPointerDown(event: PointerEvent): void {
    if (event.button !== 0) return
    rect.value = measure()
    pointers.set(event.pointerId, client(event))
    if (pointers.size === 1) listen()
  }

  function onPointerMove(event: PointerEvent): void {
    const previous = pointers.get(event.pointerId)
    if (!previous) return
    const now = client(event)
    const other = [...pointers.entries()].find(([id]) => id !== event.pointerId)?.[1]
    viewport.value = other
      ? pinch(viewport.value, rect.value, [previous, other], [now, other])
      : panBy(viewport.value, now.x - previous.x, now.y - previous.y)
    pointers.set(event.pointerId, now)
  }

  function onPointerUp(event: PointerEvent): void {
    pointers.delete(event.pointerId)
    if (pointers.size === 0) unlisten()
  }

  /** Setas, `+`, `-` e `0`. Devolve se a tecla foi usada. */
  function onKeydown(event: KeyboardEvent): boolean {
    rect.value = measure()
    const next = keyboardViewport(event.key, viewport.value, rect.value, size.value)
    if (!next) return false
    viewport.value = next
    return true
  }

  function onResize(): void {
    rect.value = measure()
  }

  function listen(): void {
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
  }

  function unlisten(): void {
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('pointercancel', onPointerUp)
  }

  watch(size, fit)
  onMounted(() => {
    fit()
    window.addEventListener('resize', onResize)
  })
  onBeforeUnmount(() => {
    unlisten()
    window.removeEventListener('resize', onResize)
  })

  return { box, fit, onWheel, onPointerDown, onKeydown }
}
