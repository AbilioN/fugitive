<script setup lang="ts">
// A ilustração da tela inicial: um pedaço de cidade com as linhas dos transportes, dois detetives
// e o fugitivo escondido. Só decora; quem explica o jogo é o texto ao lado.
const STATIONS = [
  { id: 1, x: 62, y: 62 },
  { id: 2, x: 156, y: 40 },
  { id: 3, x: 258, y: 66 },
  { id: 4, x: 86, y: 150 },
  { id: 5, x: 190, y: 128 },
  { id: 6, x: 318, y: 168 },
  { id: 7, x: 138, y: 212 },
  { id: 8, x: 246, y: 206 },
] as const

type Id = (typeof STATIONS)[number]['id']
const at = (id: Id) => STATIONS.find((station) => station.id === id) ?? STATIONS[0]

const TAXI: [Id, Id][] = [
  [1, 2],
  [2, 3],
  [1, 4],
  [4, 5],
  [5, 3],
  [4, 7],
  [7, 8],
]
const BUS: [Id, Id][] = [
  [1, 5],
  [5, 8],
]
const METRO: Id[] = [2, 5, 7]
const FERRY: [Id, Id][] = [
  [3, 6],
  [8, 6],
]
const metroPoints = METRO.map((id) => `${at(id).x},${at(id).y}`).join(' ')
</script>

<template>
  <svg class="art" viewBox="0 0 360 250" aria-hidden="true" focusable="false">
    <rect x="1" y="1" width="358" height="248" rx="22" class="land" />
    <path
      d="M232 112C292 92 358 104 359 128V227a22 22 0 0 1-22 22H196C232 220 206 146 232 112Z"
      class="water"
    />
    <g class="park">
      <circle cx="110" cy="96" r="24" />
      <circle cx="128" cy="104" r="16" />
    </g>

    <line
      v-for="[a, b] in TAXI"
      :key="`t${a}-${b}`"
      :x1="at(a).x"
      :y1="at(a).y"
      :x2="at(b).x"
      :y2="at(b).y"
      stroke="#4C9BE8"
      stroke-width="5"
      stroke-linecap="round"
    />
    <line
      v-for="[a, b] in BUS"
      :key="`b${a}-${b}`"
      :x1="at(a).x"
      :y1="at(a).y"
      :x2="at(b).x"
      :y2="at(b).y"
      stroke="#E8833A"
      stroke-width="5"
      stroke-dasharray="12 7"
      stroke-linecap="round"
    />
    <polyline
      :points="metroPoints"
      fill="none"
      stroke="#8E44AD"
      stroke-width="9"
      stroke-linejoin="round"
    />
    <polyline
      :points="metroPoints"
      fill="none"
      stroke="#fff"
      stroke-width="3"
      stroke-linejoin="round"
    />
    <line
      v-for="[a, b] in FERRY"
      :key="`f${a}-${b}`"
      :x1="at(a).x"
      :y1="at(a).y"
      :x2="at(b).x"
      :y2="at(b).y"
      stroke="#0E7C7B"
      stroke-width="4"
      stroke-dasharray="4 7"
      stroke-linecap="round"
    />

    <circle cx="190" cy="128" r="27" class="halo" />

    <g v-for="station in STATIONS" :key="station.id" class="station">
      <circle :cx="station.x" :cy="station.y" r="12" />
      <text :x="station.x" :y="station.y" dy="0.36em" text-anchor="middle">{{ station.id }}</text>
    </g>

    <g class="piece" transform="translate(40 38)">
      <rect x="-14" y="-14" width="28" height="28" rx="14" fill="#3446a8" />
      <text dy="0.36em" text-anchor="middle">D1</text>
    </g>
    <g class="piece" transform="translate(272 228)">
      <rect x="-14" y="-14" width="28" height="28" rx="14" fill="#b5487a" />
      <text dy="0.36em" text-anchor="middle">D2</text>
    </g>
    <g class="fugitive" transform="translate(216 104) rotate(45)">
      <rect x="-13" y="-13" width="26" height="26" rx="3" />
    </g>
    <text x="216" y="104" dy="0.36em" text-anchor="middle" class="question">?</text>
  </svg>
</template>

<style scoped>
.art {
  width: 100%;
  height: auto;
  filter: drop-shadow(0 10px 24px rgb(30 42 51 / 14%));
}

.land {
  fill: #fbf7ef;
  stroke: var(--line);
}

.water {
  fill: #d4e8f6;
}

.park {
  fill: #cfe5c8;
}

.halo {
  fill: rgb(164 71 28 / 10%);
  stroke: var(--warn);
  stroke-width: 2;
  stroke-dasharray: 5 5;
}

.station circle {
  fill: #fff;
  stroke: var(--ink);
  stroke-width: 3;
}

.station text {
  fill: var(--ink);
  font-size: 12px;
  font-weight: 800;
}

.piece rect {
  stroke: #fff;
  stroke-width: 3;
}

.piece text {
  fill: #fff;
  font-size: 11px;
  font-weight: 800;
}

.fugitive rect {
  fill: #fff;
  stroke: var(--warn);
  stroke-width: 3;
  stroke-dasharray: 5 4;
}

.question {
  fill: var(--warn);
  font-size: 15px;
  font-weight: 900;
}
</style>
