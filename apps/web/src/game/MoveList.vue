<script setup lang="ts">
import { computed } from 'vue'
import { moveOptionText } from '../i18n/pt-BR'
import { useRoomStore } from '../stores/room'

// Os lances possíveis como lista de botões: a alternativa ao mapa para teclado e leitor de tela.
const store = useRoomStore()

const labels = computed(
  () => new Map((store.city?.map.stations ?? []).map((station) => [station.id, station.label])),
)
const items = computed(() =>
  store.options.map((option) => ({
    station: option.station,
    text: moveOptionText(
      option.station,
      labels.value.get(option.station),
      option.tickets.map((ticket) => ticket.ticket),
    ),
  })),
)
</script>

<template>
  <section v-if="items.length > 0" class="moves card">
    <h2 id="moves-title">Lances possíveis</h2>
    <ul aria-label="Lances possíveis">
      <li v-for="item in items" :key="item.station">
        <button
          class="move"
          type="button"
          :data-move="item.station"
          :aria-pressed="store.station === item.station"
          @click="store.selectStation(item.station)"
        >
          {{ item.text }}
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.moves {
  display: grid;
  gap: 0.4rem;
  max-height: 12rem;
  padding: 0.6rem 0.75rem;
  overflow: auto;
}

.moves h2 {
  margin: 0;
  font-size: 0.95rem;
}

.moves ul {
  display: grid;
  gap: 0.25rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.move {
  width: 100%;
  padding: 0.35rem 0.5rem;
  border: 1px solid var(--line);
  border-radius: calc(var(--radius) * 0.7);
  background: var(--card);
  color: var(--ink);
  text-align: left;
  cursor: pointer;
}

.move:hover,
.move[aria-pressed='true'] {
  border-color: var(--accent);
  background: var(--accent-soft);
}
</style>
