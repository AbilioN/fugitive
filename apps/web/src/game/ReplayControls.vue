<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { replayMoveText } from '../i18n/pt-BR'
import { useRoomStore } from '../stores/room'

// Os controles do replay do fim de jogo (ADR-0009). "Tocar" anda um lance por intervalo até o
// fim; nada anda sem o jogador pedir.
const STEP_MS = 900

const store = useRoomStore()
const frame = computed(() => store.replay)
const playing = ref(false)
let timer: ReturnType<typeof setInterval> | undefined

const description = computed(() => {
  const last = frame.value?.last
  return last ? replayMoveText(last) : 'Posições de início'
})

function stop(): void {
  playing.value = false
  if (timer !== undefined) clearInterval(timer)
  timer = undefined
}

function step(delta: number): void {
  if (frame.value) store.seekReplay(frame.value.step + delta)
}

function togglePlay(): void {
  const current = frame.value
  if (!current) return
  if (playing.value) {
    stop()
    return
  }
  if (current.step >= current.total) store.seekReplay(0)
  playing.value = true
  timer = setInterval(() => {
    step(1)
  }, STEP_MS)
}

function seek(event: Event): void {
  if (event.target instanceof HTMLInputElement) store.seekReplay(Number(event.target.value))
}

function close(): void {
  stop()
  store.closeReplay()
}

watch(
  () => frame.value && frame.value.step >= frame.value.total,
  (atEnd) => {
    if (atEnd) stop()
  },
)
onBeforeUnmount(stop)
</script>

<template>
  <section v-if="frame" data-testid="replay" class="replay card" aria-label="Replay da partida">
    <header class="head">
      <h2>Replay</h2>
      <button class="button small" type="button" aria-label="Sair do replay" @click="close">
        Sair
      </button>
    </header>
    <p class="step" aria-live="polite">
      <span>
        <strong>Lance {{ frame.step }} de {{ frame.total }}</strong>
        <span v-if="frame.last"> · Rodada {{ frame.last.round }}</span>
      </span>
      <span class="move">{{ description }}</span>
    </p>
    <input
      class="slider"
      type="range"
      min="0"
      :max="frame.total"
      :value="frame.step"
      aria-label="Lance do replay"
      @input="seek"
    />
    <div class="controls">
      <button
        class="button"
        type="button"
        aria-label="Lance anterior"
        :disabled="frame.step === 0"
        @click="step(-1)"
      >
        <span aria-hidden="true">‹</span>
      </button>
      <button
        class="button primary"
        type="button"
        :aria-label="playing ? 'Pausar' : 'Tocar'"
        @click="togglePlay"
      >
        {{ playing ? 'Pausar' : 'Tocar' }}
      </button>
      <button
        class="button"
        type="button"
        aria-label="Próximo lance"
        :disabled="frame.step === frame.total"
        @click="step(1)"
      >
        <span aria-hidden="true">›</span>
      </button>
    </div>
  </section>
</template>

<style scoped>
.replay {
  display: grid;
  gap: 0.6rem;
  border-top: 5px solid var(--violet);
}

.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.head h2 {
  margin: 0;
  font-size: 1.05rem;
}

.step {
  display: grid;
  gap: 0.15rem;
  margin: 0;
}

.move {
  color: var(--ink-soft);
  font-size: 0.9rem;
}

.slider {
  width: 100%;
  accent-color: var(--accent);
}

.controls {
  display: grid;
  grid-template-columns: 3rem 1fr 3rem;
  gap: 0.5rem;
}

.small {
  padding: 0.25rem 0.6rem;
  font-size: 0.85rem;
}
</style>
