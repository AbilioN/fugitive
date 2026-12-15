<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { endMessage } from '../i18n/pt-BR'
import { useRoomStore } from '../stores/room'
import AppIcon from '../ui/AppIcon.vue'

const store = useRoomStore()
const router = useRouter()

const message = computed(() => (store.view?.result ? endMessage(store.view.result) : null))
/** Quem venceu pinta o cartão: o lado do fugitivo é quente; o dos detetives, frio. */
const winner = computed(() => store.view?.result?.winner ?? null)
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
  <section v-if="message" data-testid="game-over" class="over" :class="[winner, { won }]">
    <p class="result">
      <span class="emblem" aria-hidden="true">
        <AppIcon :name="winner === 'fugitive' ? 'fugitive' : 'detective'" />
      </span>
      <span>{{ won ? 'Vitória!' : 'Fim de jogo' }}</span>
    </p>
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
        <AppIcon name="play" />
        Ver replay
      </button>
    </div>
  </section>
</template>

<style scoped>
.over {
  display: grid;
  gap: 0.4rem;
  padding: 1.1rem;
  border-radius: calc(var(--radius) * 1.5);
  background: var(--gradient-cool);
  color: #fff;
  box-shadow: 0 10px 26px rgb(30 42 51 / 26%);
  animation: pop 0.35s ease-out;
}

.over.fugitive {
  background: var(--gradient-warm);
}

@keyframes pop {
  from {
    opacity: 0;
    transform: scale(0.96);
  }
}

.result {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.8rem;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.emblem {
  display: grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  border-radius: 999px;
  background: rgb(255 255 255 / 22%);
  font-size: 1.05rem;
}

.over h2 {
  font-size: 1.35rem;
}

.over p {
  margin: 0;
}

.over .muted {
  color: #f1f3ff;
  font-size: 0.85rem;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.5rem;
}

.actions .button {
  border-color: transparent;
  background: #fff;
  color: var(--accent-deep);
}

.over.fugitive .actions .button {
  color: var(--warn);
}

.actions .button.primary {
  background: var(--ink);
  color: #fff;
  box-shadow: none;
}
</style>
