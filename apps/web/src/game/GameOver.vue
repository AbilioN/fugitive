<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { endMessage } from '../i18n/pt-BR'
import { useRoomStore } from '../stores/room'

const store = useRoomStore()
const router = useRouter()

const message = computed(() => (store.view?.result ? endMessage(store.view.result) : null))
const won = computed(() => {
  const view = store.view
  if (!view?.result) return false
  return (view.result.winner === 'fugitive') === (view.role === 'fugitive')
})

async function goHome(): Promise<void> {
  store.leave()
  await router.push('/')
}
</script>

<template>
  <section v-if="message" data-testid="game-over" class="over" :class="{ won }">
    <h2>{{ message.title }}</h2>
    <p>{{ message.reason }}</p>
    <p class="muted">O trajeto do fugitivo está no mapa e no diário.</p>
    <div class="actions">
      <button class="button primary" type="button" @click="goHome">Voltar ao início</button>
      <button
        v-if="store.view?.replay && !store.replay"
        data-testid="open-replay"
        class="button"
        type="button"
        @click="store.openReplay()"
      >
        Ver replay
      </button>
    </div>
  </section>
</template>

<style scoped>
.over {
  display: grid;
  gap: 0.4rem;
  padding: 1rem;
  border-radius: calc(var(--radius) * 1.4);
  background: var(--ink);
  color: var(--paper);
}

.over h2 {
  font-size: 1.3rem;
}

.over p {
  margin: 0;
}

.over .muted {
  color: #c8cfd6;
  font-size: 0.85rem;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.4rem;
}
</style>
