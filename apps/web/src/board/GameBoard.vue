<script setup lang="ts">
import { computed, ref } from 'vue'
import type { StationOption } from '../game/moves'
import TicketPicker from '../game/TicketPicker.vue'
import { pieceLabel, pieceShortLabel } from '../i18n/pt-BR'
import { useRoomStore } from '../stores/room'
import { connectionLines, drawingUnit } from './lines'
import MapLegend from './MapLegend.vue'
import { usePanZoom } from './usePanZoom'

const store = useRoomStore()

const svg = ref<SVGSVGElement | null>(null)
const city = computed(() => store.city)
const view = computed(() => store.view)
const size = computed(() => city.value?.map.background ?? { width: 1000, height: 700 })
const { box, fit, onWheel, onPointerDown, onKeydown } = usePanZoom(svg, size)

const unit = computed(() => drawingUnit(city.value?.map ?? { background: size.value }))
const radius = computed(() => unit.value * 4)
const lines = computed(() => (city.value ? connectionLines(city.value.map) : []))
const stations = computed(() => city.value?.map.stations ?? [])
const position = computed(() => new Map(stations.value.map((station) => [station.id, station])))
const reach = computed(() => new Map(store.options.map((option) => [option.station, option])))

/** Uma cor por transporte que leva à estação: os anéis do destaque. */
function ringColors(option: StationOption): string[] {
  const colors = option.tickets.flatMap((ticket) => ticket.transports.map((t) => t.color))
  return [...new Set(colors)]
}

const PIECE_COLORS = ['--piece-1', '--piece-2', '--piece-3', '--piece-4', '--piece-5']

const pieces = computed(() =>
  (view.value?.pieces ?? []).flatMap((piece, index) => {
    // No replay, cada peça fica onde estava no lance escolhido.
    const station = store.replay?.pieces.get(piece.id) ?? piece.station
    const at = position.value.get(station)
    if (!at) return []
    const color =
      piece.kind === 'police'
        ? 'var(--piece-police)'
        : `var(${PIECE_COLORS[index % PIECE_COLORS.length] ?? '--piece-1'})`
    const mine = view.value?.controlledPieces.includes(piece.id) ?? false
    return [{ ...piece, station, at, color, mine, short: pieceShortLabel(piece.id) }]
  }),
)

/** Só o próprio fugitivo vê onde está; no replay, todos veem onde ele estava. */
const fugitive = computed(() => {
  const frame = store.replay
  if (frame) {
    const at = position.value.get(frame.fugitive)
    return at ? { station: frame.fugitive, at, testid: 'replay-fugitive', title: 'Fugitivo' } : null
  }
  const current = view.value
  if (current?.role !== 'fugitive') return null
  const at = position.value.get(current.fugitive.station)
  return at
    ? { station: current.fugitive.station, at, testid: 'fugitive-marker', title: 'Você está aqui' }
    : null
})

/** O último lance do replay, como uma seta de onde a peça saiu até onde chegou. */
const lastMove = computed(() => {
  const last = store.replay?.last
  const from = last ? position.value.get(last.from) : undefined
  const to = last ? position.value.get(last.to) : undefined
  return last && from && to ? { from, to, fugitive: last.piece === 'fugitive' } : null
})

/** Para os detetives: a última aparição, durante a partida. */
const reveal = computed(() => {
  const current = view.value
  const station = current?.fugitive.lastRevealed
  if (current?.role !== 'detective' || current.status !== 'in-progress' || !station) return null
  const at = position.value.get(station)
  const round = [...current.log].reverse().find((entry) => entry.revealedAt !== null)?.round
  return at ? { station, at, round } : null
})

/** O halo do assistente de dedução: onde o fugitivo pode estar. */
const possible = computed(() =>
  store.showPossible
    ? (store.possible ?? []).flatMap((station) => {
        const at = position.value.get(station)
        return at ? [{ station, at }] : []
      })
    : [],
)

/** A primeira perna de um movimento duplo, ainda não enviada. */
const midway = computed(() => {
  const leg = store.midway
  const at = leg ? position.value.get(leg.to) : undefined
  return leg && at ? { station: leg.to, at } : null
})

/** O trajeto real: o fugitivo vê o próprio; os detetives, só no fim; no replay, até o lance. */
const path = computed(() => {
  const stations =
    store.replay?.trail ?? (view.value?.fugitive.path ?? []).map((step) => step.station)
  const points = stations.flatMap((station) => position.value.get(station) ?? [])
  return points.length > 1 ? points.map((point) => `${point.x},${point.y}`).join(' ') : null
})

function stationName(id: number, label?: string): string {
  const option = reach.value.get(id)
  const base = label ? `Estação ${id}, ${label}` : `Estação ${id}`
  return option ? `${base}: lance possível` : base
}

function choose(id: number): void {
  if (reach.value.has(id)) store.selectStation(id)
}

function onStationKey(id: number, event: KeyboardEvent): void {
  if (event.key !== 'Enter' && event.key !== ' ') return
  event.preventDefault()
  event.stopPropagation()
  choose(id)
}

function onBoardKey(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    store.cancel()
    return
  }
  if (onKeydown(event)) event.preventDefault()
}
</script>

<template>
  <div
    data-testid="board"
    class="board"
    tabindex="0"
    role="group"
    aria-label="Mapa da cidade. Setas movem, + e - aproximam, 0 enquadra."
    @keydown="onBoardKey"
  >
    <svg
      ref="svg"
      class="canvas"
      :viewBox="box"
      preserveAspectRatio="xMinYMin meet"
      @wheel.prevent="onWheel"
    >
      <defs>
        <pattern
          id="possible-hatch"
          patternUnits="userSpaceOnUse"
          :width="unit * 2"
          :height="unit * 2"
          patternTransform="rotate(45)"
        >
          <line x1="0" y1="0" x2="0" :y2="unit * 2" class="hatch" :stroke-width="unit * 0.7" />
        </pattern>
      </defs>
      <rect
        data-testid="board-paper"
        class="paper"
        :x="-size.width"
        :y="-size.height"
        :width="size.width * 3"
        :height="size.height * 3"
        @pointerdown="onPointerDown"
      />
      <image
        v-if="city"
        data-testid="board-image"
        :href="city.backgroundUrl"
        :width="size.width"
        :height="size.height"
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
      </g>

      <g pointer-events="none">
        <circle
          v-for="halo in possible"
          :key="halo.station"
          :data-testid="`possible-${halo.station}`"
          data-possible="true"
          :data-station="halo.station"
          class="possible"
          :cx="halo.at.x"
          :cy="halo.at.y"
          :r="radius * 2.1"
          :stroke-width="unit * 0.5"
          :stroke-dasharray="`${unit * 1.2} ${unit * 0.8}`"
        />
      </g>

      <polyline
        v-if="path"
        data-testid="fugitive-path"
        class="path"
        :points="path"
        :stroke-width="unit * 1.2"
        :stroke-dasharray="`${unit * 2.5} ${unit * 1.5}`"
        pointer-events="none"
      />

      <g
        v-for="station in stations"
        :key="station.id"
        class="station"
        :class="{ reachable: reach.has(station.id), selected: store.station === station.id }"
        :transform="`translate(${station.x} ${station.y})`"
      >
        <g
          v-if="reach.get(station.id)"
          :data-testid="`reach-${station.id}`"
          class="reach"
          pointer-events="none"
        >
          <circle
            v-for="(color, index) in ringColors(reach.get(station.id) as StationOption)"
            :key="color"
            :r="radius * (1.45 + index * 0.4)"
            :stroke="color"
            :stroke-width="unit * 0.9"
            fill="none"
          />
        </g>
        <circle
          class="disc"
          :data-testid="`station-${station.id}`"
          :data-station="station.id"
          :data-reachable="reach.has(station.id) ? 'true' : undefined"
          :role="reach.has(station.id) ? 'button' : 'img'"
          :tabindex="reach.has(station.id) ? 0 : undefined"
          :aria-label="stationName(station.id, station.label)"
          :r="radius"
          :stroke-width="unit * 0.5"
          @click="choose(station.id)"
          @keydown="onStationKey(station.id, $event)"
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

      <g pointer-events="none">
        <g
          v-if="reveal"
          data-testid="reveal-marker"
          class="reveal"
          :data-station="reveal.station"
          :transform="`translate(${reveal.at.x} ${reveal.at.y})`"
        >
          <title>O fugitivo foi visto aqui na rodada {{ reveal.round }}</title>
          <circle
            :r="radius * 2"
            :stroke-width="unit * 0.8"
            :stroke-dasharray="`${unit * 1.5} ${unit}`"
          />
          <text :y="-radius * 2.4" text-anchor="middle" :font-size="radius * 1.1">
            ?{{ reveal.round }}
          </text>
        </g>

        <g
          v-for="piece in pieces"
          :key="piece.id"
          :data-testid="`piece-${piece.id}`"
          class="piece"
          :class="{ mine: piece.mine, police: piece.kind === 'police' }"
          :data-station="piece.station"
          :transform="`translate(${piece.at.x} ${piece.at.y})`"
        >
          <title>{{ pieceLabel(piece.id) }}</title>
          <rect
            :x="-radius * 1.25"
            :y="-radius * 1.25"
            :width="radius * 2.5"
            :height="radius * 2.5"
            :rx="piece.kind === 'police' ? radius * 0.3 : radius * 1.25"
            :fill="piece.color"
            :stroke-width="unit * 0.7"
          />
          <text text-anchor="middle" dy="0.35em" :font-size="radius * 1.05">{{ piece.short }}</text>
        </g>

        <line
          v-if="lastMove"
          data-testid="replay-last"
          class="last-move"
          :class="{ fugitive: lastMove.fugitive }"
          :x1="lastMove.from.x"
          :y1="lastMove.from.y"
          :x2="lastMove.to.x"
          :y2="lastMove.to.y"
          :stroke-width="unit * 1.4"
          :stroke-dasharray="`${unit * 0.5} ${unit * 1.5}`"
        />

        <g
          v-if="midway"
          class="fugitive ghost"
          :transform="`translate(${midway.at.x} ${midway.at.y}) rotate(45)`"
        >
          <rect
            :x="-radius * 1.2"
            :y="-radius * 1.2"
            :width="radius * 2.4"
            :height="radius * 2.4"
            :stroke-width="unit * 0.6"
            :stroke-dasharray="`${unit} ${unit * 0.8}`"
          />
        </g>

        <g
          v-if="fugitive"
          :data-testid="fugitive.testid"
          class="fugitive"
          :data-station="fugitive.station"
          :transform="`translate(${fugitive.at.x} ${fugitive.at.y})`"
        >
          <title>{{ fugitive.title }}</title>
          <rect
            :x="-radius * 1.2"
            :y="-radius * 1.2"
            :width="radius * 2.4"
            :height="radius * 2.4"
            :stroke-width="unit * 0.8"
            transform="rotate(45)"
          />
          <text text-anchor="middle" dy="0.35em" :font-size="radius * 1.1">F</text>
        </g>
      </g>
    </svg>

    <button
      data-testid="board-fit"
      class="fit button"
      type="button"
      title="Enquadrar o mapa inteiro (tecla 0)"
      @click="fit()"
    >
      Enquadrar
    </button>
    <p v-if="city?.map.attribution" data-testid="board-credit" class="credit">
      {{ city.map.attribution }}
    </p>
    <MapLegend />
    <TicketPicker v-if="store.selected" />
  </div>
</template>

<style scoped>
.board {
  position: relative;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: #dcd6c8;
}

.board:focus-visible {
  outline-offset: -3px;
}

.canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  user-select: none;
  touch-action: none;
}

.paper {
  fill: #dcd6c8;
  cursor: grab;
}

.fit {
  position: absolute;
  top: 0.75rem;
  right: 0.75rem;
  z-index: 5;
  box-shadow: var(--shadow);
}

.credit {
  position: absolute;
  right: 0.5rem;
  bottom: 0.4rem;
  z-index: 4;
  max-width: calc(100% - 17rem);
  margin: 0;
  padding: 0.1rem 0.4rem;
  border-radius: var(--radius);
  background: rgb(255 253 249 / 80%);
  color: var(--ink);
  font-size: 0.7rem;
  pointer-events: none;
}

.disc {
  fill: #fffdf9;
  stroke: var(--ink);
}

.reachable .disc {
  cursor: pointer;
  fill: #fff;
}

.reachable .disc:hover,
.selected .disc {
  fill: var(--accent-soft);
  stroke: var(--accent);
}

.reach {
  animation: pulse 1.6s ease-in-out infinite;
}

@keyframes pulse {
  50% {
    opacity: 0.55;
  }
}

.number {
  font-weight: 700;
  fill: var(--ink);
  pointer-events: none;
}

.label {
  fill: var(--ink);
  paint-order: stroke;
  stroke: #fffdf9;
  stroke-width: 0.3em;
  pointer-events: none;
}

.possible {
  fill: url('#possible-hatch');
  stroke: var(--warn);
}

.hatch {
  stroke: var(--warn);
  opacity: 0.55;
}

.path {
  fill: none;
  stroke: var(--warn);
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: 0.85;
}

.piece,
.fugitive {
  transition: transform 0.35s ease-in-out;
}

.piece rect {
  stroke: #fff;
}

.last-move {
  stroke: var(--accent);
  stroke-linecap: round;
  opacity: 0.8;
}

.last-move.fugitive {
  stroke: var(--warn);
}

.piece.mine rect {
  stroke: var(--ink);
}

.piece text {
  fill: #fff;
  font-weight: 800;
}

.fugitive rect {
  fill: var(--fugitive);
  stroke: var(--warn);
}

.fugitive text {
  fill: var(--warn);
  font-weight: 800;
}

.fugitive.ghost rect {
  fill: none;
}

.reveal circle {
  fill: rgb(164 71 28 / 12%);
  stroke: var(--warn);
}

.reveal text {
  fill: var(--warn);
  font-weight: 800;
  paint-order: stroke;
  stroke: #fffdf9;
  stroke-width: 0.25em;
}
</style>
