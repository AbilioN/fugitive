<script setup lang="ts">
import { computed } from 'vue'
import { moveOptionText } from '../i18n/pt-BR'
import { useRoomStore } from '../stores/room'
import AppIcon from '../ui/AppIcon.vue'
import { stationVia } from '../ui/icons'
import TransportBadge from '../ui/TransportBadge.vue'

// Os lances possíveis como lista de botões: a alternativa ao mapa para teclado e leitor de tela.
// Cada lance mostra por onde se chega (os transportes) e uma seta para a estação.
const store = useRoomStore()

const labels = computed(
  () => new Map((store.city?.map.stations ?? []).map((station) => [station.id, station.label])),
)
const items = computed(() =>
  store.options.map((option) => {
    const label = labels.value.get(option.station)
    return {
      station: option.station,
      label,
      via: stationVia(option),
      text: moveOptionText(
        option.station,
        label,
        option.tickets.map((ticket) => ticket.ticket),
      ),
    }
  }),
)
</script>

<template>
  <section v-if="items.length > 0" class="moves card">
    <h2 id="moves-title"><AppIcon name="arrow" /> Lances possíveis</h2>
    <ul aria-label="Lances possíveis">
      <li v-for="item in items" :key="item.station">
        <button
          class="move"
          type="button"
          :data-move="item.station"
          :aria-label="item.text"
          :aria-pressed="store.station === item.station"
          @click="store.selectStation(item.station)"
        >
          <span class="via">
            <TransportBadge
              v-for="via in item.via"
              :key="via.id"
              :icon="via.icon"
              :color="via.color"
            />
          </span>
          <AppIcon name="arrow" class="arrow" />
          <span class="destination station-disc">{{ item.station }}</span>
          <!-- O espaço faz o texto visível ("8 Candelária") caber no nome lido (WCAG 2.5.3). -->
          {{ ' ' }}<span v-if="item.label" class="name">{{ item.label }}</span>
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.moves {
  display: grid;
  gap: 0.5rem;
  max-height: 14rem;
  padding: 0.7rem 0.75rem;
  overflow: auto;
  border-top: 4px solid var(--accent);
}

.moves h2 {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0;
  font-size: 0.95rem;
  color: var(--accent);
}

.moves ul {
  display: grid;
  gap: 0.3rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.move {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  width: 100%;
  padding: 0.35rem 0.55rem;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--card);
  color: var(--ink);
  text-align: left;
  cursor: pointer;
  transition:
    background 0.15s,
    border-color 0.15s,
    transform 0.15s;
}

.move:hover {
  border-color: var(--accent);
  background: var(--accent-soft);
  transform: translateX(2px);
}

.move[aria-pressed='true'],
.move[aria-pressed='true']:hover {
  border-color: var(--accent);
  background: var(--accent);
  color: var(--accent-ink);
}

.via {
  display: flex;
  gap: 0.2rem;
}

.arrow {
  color: var(--ink-soft);
}

.move[aria-pressed='true'] .arrow {
  color: var(--accent-ink);
}

.name {
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
