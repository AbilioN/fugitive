<script setup lang="ts">
import { computed } from 'vue'
import { possibleCount } from '../i18n/pt-BR'
import { useRoomStore } from '../stores/room'

// Assistente de dedução (ADR-0009): quantas estações restam e o botão que mostra ou oculta o halo.
const store = useRoomStore()

const count = computed(() => {
  const possible = store.possible
  const role = store.view?.role
  return possible && role ? possibleCount(possible.length, role) : null
})
</script>

<template>
  <div v-if="count" class="deduction">
    <p data-testid="possible-count" class="count">
      <svg class="swatch" viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="7" />
        <path d="M2 10 10 2M4 14 14 4M8 15 15 8" />
      </svg>
      {{ count }}
    </p>
    <button
      class="button small"
      type="button"
      :aria-pressed="store.showPossible"
      :aria-label="
        store.showPossible ? 'Ocultar as posições possíveis' : 'Mostrar as posições possíveis'
      "
      @click="store.togglePossible()"
    >
      {{ store.showPossible ? 'Ocultar' : 'Mostrar' }}
    </button>
  </div>
</template>

<style scoped>
.deduction {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  padding: 0.55rem 0.75rem;
  border: 1.5px dashed #e3a587;
  border-radius: calc(var(--radius) * 1.3);
  background: var(--warn-soft);
}

.count {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0;
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--ink);
}

.swatch {
  flex: none;
  width: 1.1rem;
  height: 1.1rem;
  fill: none;
  stroke: var(--warn);
  stroke-width: 1.5;
}

.small {
  padding: 0.25rem 0.6rem;
  font-size: 0.85rem;
}
</style>
