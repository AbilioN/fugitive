<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useEditorStore } from './store'

const editor = useEditorStore()
const station = computed(() => editor.selectedStation)
const problem = ref('')
/** Rascunhos dos campos: só viram alteração no mapa ao confirmar (change). */
const number = ref(0)
const label = ref('')

const REASONS = {
  'invalid-id': 'Use um número inteiro maior que zero.',
  'id-taken': 'Já existe uma estação com esse número.',
  'unknown-station': 'Selecione uma estação.',
} as const

watch(
  station,
  (current, previous) => {
    if (current?.id !== previous?.id) problem.value = ''
    number.value = current?.id ?? 0
    label.value = current?.label ?? ''
  },
  { immediate: true },
)

const isStart = computed(() =>
  station.value ? (editor.map?.startStations.includes(station.value.id) ?? false) : false,
)

const connections = computed(() => {
  const map = editor.map
  const current = station.value
  if (!map || !current) return []
  return map.connections
    .filter(({ a, b }) => a === current.id || b === current.id)
    .map((connection) => {
      const transport = map.transports.find(({ id }) => id === connection.transport)
      return {
        ...connection,
        other: connection.a === current.id ? connection.b : connection.a,
        label: transport?.label ?? connection.transport,
        color: transport?.color ?? '#8a9199',
      }
    })
})

function renumber(): void {
  const reason = editor.renumber(number.value)
  problem.value = reason ? REASONS[reason] : ''
}
</script>

<template>
  <section v-if="station" class="panel" data-testid="station-inspector">
    <h2>Estação {{ station.id }}</h2>
    <label>
      Número
      <input
        v-model.number="number"
        type="number"
        min="1"
        step="1"
        data-testid="station-number"
        @change="renumber"
      />
    </label>
    <p v-if="problem" role="alert">{{ problem }}</p>
    <label>
      Nome
      <input
        v-model="label"
        type="text"
        placeholder="ex.: Central do Brasil"
        data-testid="station-label"
        @change="editor.setLabel(label)"
      />
    </label>
    <label>
      <input
        type="checkbox"
        :checked="isStart"
        data-testid="station-start"
        @change="editor.toggleStart()"
      />
      Estação de início
    </label>
    <p class="coords">x {{ station.x }}, y {{ station.y }}</p>
    <h3>Conexões</h3>
    <p v-if="connections.length === 0">Nenhuma.</p>
    <ul>
      <li
        v-for="connection in connections"
        :key="`${connection.a}-${connection.b}-${connection.transport}`"
      >
        <span class="swatch" :style="{ background: connection.color }" />
        {{ connection.label }} até {{ connection.other }}
        <button
          type="button"
          :data-testid="`remove-connection-${connection.a}-${connection.b}-${connection.transport}`"
          @click="editor.removeConnection(connection.a, connection.b, connection.transport)"
        >
          remover
        </button>
      </li>
    </ul>
    <button type="button" data-testid="delete-station" @click="editor.deleteSelected()">
      Apagar estação
    </button>
  </section>
</template>

<style scoped>
h3 {
  margin: 0.75rem 0 0.25rem;
  font-size: 0.85rem;
}

ul {
  margin: 0 0 0.75rem;
  padding: 0;
  list-style: none;
}

li {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin: 0.2rem 0;
}

.swatch {
  width: 0.8rem;
  height: 0.8rem;
  border-radius: 50%;
}

.coords {
  color: #6b737b;
}
</style>
