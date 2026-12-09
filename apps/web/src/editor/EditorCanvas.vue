<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { Point } from './document'
import {
  fitToView,
  offsetSegment,
  panBy,
  parallelOffset,
  toMapPoint,
  viewBox,
  zoomAt,
  type ScreenRect,
  type Viewport,
} from './geometry'
import { useEditorStore } from './store'

const editor = useEditorStore()

const svg = ref<SVGSVGElement | null>(null)
const viewport = ref<Viewport>({ x: 0, y: 0, scale: 1 })
const rect = ref<ScreenRect>({ left: 0, top: 0, width: 1000, height: 700 })
/** Posição do cursor no mapa, para a prévia da conexão em andamento. */
const cursor = ref<Point | null>(null)

const size = computed(() => editor.map?.background ?? { width: 1000, height: 700 })
/** Unidade de desenho proporcional ao tamanho da imagem: linhas e estações legíveis em qualquer mapa. */
const unit = computed(() => Math.max(size.value.width, size.value.height) / 500)
const radius = computed(() => unit.value * 4)
const box = computed(() => viewBox(viewport.value, rect.value))

const stations = computed(() => editor.map?.stations ?? [])
const starts = computed(() => new Set(editor.map?.startStations ?? []))

const DASHES: Readonly<Record<string, (u: number) => string>> = {
  dashed: (u) => `${u * 3} ${u * 2}`,
  dotted: (u) => `${u * 0.1} ${u * 1.6}`,
}

/** Conexões prontas para desenhar; as paralelas entre as mesmas estações ficam lado a lado. */
const lines = computed(() => {
  const map = editor.map
  if (!map) return []
  const position = new Map(map.stations.map((station) => [station.id, station]))
  const transports = new Map(map.transports.map((transport) => [transport.id, transport]))
  const groups = new Map<string, number>()
  const indexes = map.connections.map(({ a, b }) => {
    const key = `${Math.min(a, b)}-${Math.max(a, b)}`
    const index = groups.get(key) ?? 0
    groups.set(key, index + 1)
    return { key, index }
  })
  return map.connections.flatMap((connection, i) => {
    const from = position.get(connection.a)
    const to = position.get(connection.b)
    const slot = indexes[i]
    if (!from || !to || !slot) return []
    const transport = transports.get(connection.transport)
    const count = groups.get(slot.key) ?? 1
    const [start, end] = offsetSegment(from, to, parallelOffset(slot.index, count, unit.value * 2))
    const pattern = transport?.pattern ?? 'solid'
    return [
      {
        id: `${connection.a}-${connection.b}-${connection.transport}`,
        start,
        end,
        color: transport?.color ?? '#8a9199',
        width: unit.value * (pattern === 'double' ? 1.8 : 1.1),
        dash: DASHES[pattern]?.(unit.value),
        double: pattern === 'double',
      },
    ]
  })
})

const pendingStation = computed(() =>
  stations.value.find((station) => station.id === editor.pending),
)

function measure(): ScreenRect {
  const box = svg.value?.getBoundingClientRect()
  if (!box || box.width === 0 || box.height === 0) return rect.value
  return { left: box.left, top: box.top, width: box.width, height: box.height }
}

function fit(): void {
  rect.value = measure()
  viewport.value = fitToView(size.value, rect.value)
}

function onResize(): void {
  rect.value = measure()
}

const client = (event: PointerEvent | WheelEvent): Point => ({ x: event.clientX, y: event.clientY })
const mapPoint = (event: PointerEvent | WheelEvent) =>
  toMapPoint(viewport.value, rect.value, client(event))

type Gesture = { kind: 'pan'; last: Point; moved: boolean } | { kind: 'drag' }
let gesture: Gesture | null = null

function onBackgroundDown(event: PointerEvent): void {
  if (event.button !== 0) return
  rect.value = measure()
  if (editor.tool === 'station') {
    editor.clickMap(mapPoint(event))
    return
  }
  gesture = { kind: 'pan', last: client(event), moved: false }
  listen()
}

function onStationDown(id: number, event: PointerEvent): void {
  if (event.button !== 0) return
  rect.value = measure()
  if (editor.tool !== 'select') {
    editor.clickStation(id)
    return
  }
  editor.startDrag(id)
  gesture = { kind: 'drag' }
  listen()
}

function onMove(event: PointerEvent): void {
  if (gesture?.kind === 'pan') {
    const now = client(event)
    viewport.value = panBy(viewport.value, now.x - gesture.last.x, now.y - gesture.last.y)
    gesture = { kind: 'pan', last: now, moved: true }
  } else if (gesture?.kind === 'drag') {
    editor.dragTo(mapPoint(event))
  }
}

function onUp(event: PointerEvent): void {
  if (gesture?.kind === 'pan' && !gesture.moved) editor.clickMap(mapPoint(event))
  if (gesture?.kind === 'drag') editor.endDrag()
  gesture = null
  unlisten()
}

function onHover(event: PointerEvent): void {
  cursor.value = editor.pending === null ? null : mapPoint(event)
}

function onWheel(event: WheelEvent): void {
  rect.value = measure()
  viewport.value = zoomAt(viewport.value, mapPoint(event), event.deltaY < 0 ? 1.2 : 1 / 1.2)
}

function listen(): void {
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
}

function unlisten(): void {
  window.removeEventListener('pointermove', onMove)
  window.removeEventListener('pointerup', onUp)
}

watch(() => editor.map?.id, fit)

onMounted(() => {
  fit()
  window.addEventListener('resize', onResize)
})

onBeforeUnmount(() => {
  unlisten()
  window.removeEventListener('resize', onResize)
})
</script>

<template>
  <div class="stage">
    <svg
      ref="svg"
      class="canvas"
      :class="`tool-${editor.tool}`"
      data-testid="editor-canvas"
      :viewBox="box"
      preserveAspectRatio="xMinYMin meet"
      @wheel.prevent="onWheel"
      @pointermove="onHover"
    >
      <rect
        data-testid="canvas-background"
        class="paper"
        :x="-size.width"
        :y="-size.height"
        :width="size.width * 3"
        :height="size.height * 3"
        @pointerdown="onBackgroundDown"
      />
      <image
        v-if="editor.backgroundUrl"
        data-testid="canvas-image"
        :href="editor.backgroundUrl"
        :width="size.width"
        :height="size.height"
        pointer-events="none"
      />
      <rect
        class="frame"
        :width="size.width"
        :height="size.height"
        :stroke-width="unit * 0.4"
        pointer-events="none"
      />

      <g pointer-events="none">
        <template v-for="line in lines" :key="line.id">
          <line
            :data-testid="`connection-${line.id}`"
            :x1="line.start.x"
            :y1="line.start.y"
            :x2="line.end.x"
            :y2="line.end.y"
            :stroke="line.color"
            :stroke-width="line.width"
            :stroke-dasharray="line.dash"
            stroke-linecap="round"
          />
          <line
            v-if="line.double"
            :x1="line.start.x"
            :y1="line.start.y"
            :x2="line.end.x"
            :y2="line.end.y"
            stroke="#fff"
            :stroke-width="line.width / 3"
          />
        </template>
        <line
          v-if="pendingStation && cursor"
          class="preview"
          :x1="pendingStation.x"
          :y1="pendingStation.y"
          :x2="cursor.x"
          :y2="cursor.y"
          :stroke-width="unit * 0.8"
          :stroke-dasharray="`${unit * 2} ${unit * 1.5}`"
        />
      </g>

      <g
        v-for="station in stations"
        :key="station.id"
        :data-testid="`station-${station.id}`"
        class="station"
        :class="{
          start: starts.has(station.id),
          selected: editor.selected === station.id,
          pending: editor.pending === station.id,
          highlighted: editor.highlighted.includes(station.id),
        }"
        :transform="`translate(${station.x} ${station.y})`"
        @pointerdown.stop="onStationDown(station.id, $event)"
      >
        <circle
          v-if="editor.highlighted.includes(station.id)"
          class="halo"
          :r="radius * 1.8"
          :stroke-width="unit"
        />
        <circle
          class="disc"
          :r="radius"
          :stroke-width="starts.has(station.id) ? unit * 1.1 : unit * 0.5"
        />
        <text class="number" text-anchor="middle" dy="0.35em" :font-size="radius">
          {{ station.id }}
        </text>
        <text
          v-if="station.label"
          class="label"
          :x="radius * 1.3"
          :y="-radius"
          :font-size="radius * 0.85"
        >
          {{ station.label }}
        </text>
      </g>
    </svg>
  </div>
</template>

<style scoped>
/* O tamanho vem só do layout: o SVG preenche o palco, sem largura intrínseca vinda do viewBox. */
.stage {
  position: relative;
  flex: 1;
  min-width: 0;
  overflow: hidden;
}

.canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  background: #dfe3e6;
  user-select: none;
  touch-action: none;
}

.paper {
  fill: #dfe3e6;
  cursor: grab;
}

.tool-station .paper {
  cursor: crosshair;
}

.frame {
  fill: none;
  stroke: #9aa2aa;
}

.preview {
  stroke: #1d5fa8;
}

.station {
  cursor: pointer;
}

.tool-select .station {
  cursor: move;
}

.disc {
  fill: #fff;
  stroke: #2b3035;
}

.start .disc {
  fill: #e5eef9;
}

.selected .disc,
.pending .disc {
  stroke: #1d5fa8;
}

.halo {
  fill: none;
  stroke: #d0357a;
}

.number {
  font-weight: 700;
  fill: #2b3035;
  pointer-events: none;
}

.label {
  fill: #2b3035;
  paint-order: stroke;
  stroke: #fff;
  stroke-width: 0.3em;
  pointer-events: none;
}
</style>
