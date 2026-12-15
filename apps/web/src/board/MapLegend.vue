<script setup lang="ts">
import { computed } from 'vue'
import { legendTicket } from '../i18n/pt-BR'
import { useRoomStore } from '../stores/room'
import { transportIcon } from '../ui/icons'
import TransportBadge from '../ui/TransportBadge.vue'
import { transportLegend } from './lines'

// A legenda dos transportes: o nome, o bilhete e uma amostra do padrão da linha, que distingue
// os transportes sem depender só da cor. Começa fechada para não cobrir o canto do mapa.
const SAMPLE_UNIT = 2

const store = useRoomStore()
const entries = computed(() => {
  const transports = store.city?.map.transports ?? []
  const icons = new Map(transports.map((transport) => [transport.id, transportIcon(transport)]))
  return transportLegend(transports, SAMPLE_UNIT).map((entry) => ({
    ...entry,
    icon: icons.get(entry.id) ?? 'car',
  }))
})
</script>

<template>
  <details v-if="entries.length > 0" data-testid="legend" class="legend">
    <summary>Legenda</summary>
    <ul>
      <li v-for="entry in entries" :key="entry.id">
        <TransportBadge class="mark" :icon="entry.icon" :color="entry.color" />
        <svg class="sample" viewBox="0 0 40 12" aria-hidden="true">
          <line
            x1="2"
            y1="6"
            x2="38"
            y2="6"
            :stroke="entry.color"
            :stroke-width="entry.width"
            :stroke-dasharray="entry.dash"
            stroke-linecap="round"
          />
          <line
            v-if="entry.double"
            x1="2"
            y1="6"
            x2="38"
            y2="6"
            stroke="#fff"
            :stroke-width="entry.width / 3"
          />
        </svg>
        <span class="name">{{ entry.label }}</span>
        <small>{{ legendTicket(entry) }}</small>
      </li>
    </ul>
  </details>
</template>

<style scoped>
.legend {
  position: absolute;
  bottom: 0.75rem;
  left: 0.75rem;
  z-index: 5;
  max-width: 15rem;
  padding: 0.4rem 0.7rem;
  border: 1px solid var(--line);
  border-radius: calc(var(--radius) * 1.2);
  background: rgb(255 253 249 / 95%);
  box-shadow: var(--shadow);
  font-size: 0.85rem;
}

.legend summary {
  font-weight: 700;
  cursor: pointer;
}

.legend ul {
  display: grid;
  gap: 0.25rem;
  margin: 0.4rem 0 0;
  padding: 0;
  list-style: none;
}

.legend li {
  display: grid;
  grid-template-columns: 1.85rem 2.5rem minmax(0, 1fr);
  column-gap: 0.5rem;
  align-items: center;
}

.mark {
  grid-row: span 2;
}

.sample {
  grid-row: span 2;
  width: 2.5rem;
  height: 0.75rem;
}

.name {
  font-weight: 600;
}

.legend small {
  color: var(--ink-soft);
}
</style>
