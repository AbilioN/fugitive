<script setup lang="ts">
import type { RoomSettingsDto } from '@foragido/contracts'
import { BOT_DIFFICULTIES, type BotDifficulty, type PlayerRole } from '@foragido/domain'
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import type { ClientError } from '../api/http'
import { BOT_DIFFICULTY_LABELS, errorMessage } from '../i18n/pt-BR'
import { useServices } from '../services'
import AppIcon from '../ui/AppIcon.vue'
import { QUICK_MATCH_PLAYERS, quickMatch, quickMatchAgainstBots } from './quick-match'

const props = defineProps<{ settings: RoomSettingsDto }>()

const services = useServices()
const router = useRouter()
const busy = ref(false)
const error = ref<ClientError | null>(null)
const difficulty = ref<BotDifficulty>('hard')

async function start(): Promise<void> {
  busy.value = true
  error.value = null
  const started = await quickMatch(services, props.settings)
  busy.value = false
  if (!started.ok) {
    error.value = started.error
    return
  }
  const code = started.value
  // A aba do fugitivo abre com `?retomar` e continua a vaga que a partida rápida ofereceu. Sem
  // `noopener` o navegador copiaria a vaga desta aba (a da Ana) para a aba nova.
  const fugitiveTab = router.resolve({ name: 'room', params: { code }, query: { retomar: '1' } })
  window.open(fugitiveTab.href, '_blank', 'noopener')
  await router.push({ name: 'room', params: { code } })
}

/** Contra bots, tudo fica nesta aba: o bot joga sozinho no servidor. */
async function againstBots(play: PlayerRole): Promise<void> {
  busy.value = true
  error.value = null
  const started = await quickMatchAgainstBots(services, props.settings, {
    play,
    difficulty: difficulty.value,
  })
  busy.value = false
  if (!started.ok) {
    error.value = started.error
    return
  }
  await router.push({ name: 'room', params: { code: started.value } })
}
</script>

<template>
  <section class="card quick" aria-labelledby="quick-match-title">
    <h2 id="quick-match-title">
      <span class="chip" aria-hidden="true"><AppIcon name="double" /></span>Partida rápida
    </h2>
    <p class="muted">
      Só em desenvolvimento. Usa o mapa e as peças de "Criar sala":
      {{ QUICK_MATCH_PLAYERS.detective }} fica com os detetives nesta aba,
      {{ QUICK_MATCH_PLAYERS.fugitive }} é o fugitivo numa aba nova, e a partida já começa.
    </p>
    <p class="muted small">
      Se o navegador bloquear a aba nova, abra o link da sala em outra aba e continue como
      {{ QUICK_MATCH_PLAYERS.fugitive }}.
    </p>
    <p v-if="error" class="alert" role="alert">{{ errorMessage(error) }}</p>
    <button
      data-testid="quick-match"
      class="button"
      type="button"
      :disabled="busy || !settings.mapId"
      @click="start"
    >
      Partida rápida
    </button>

    <p class="muted small">Ou jogue sozinho contra bots do servidor, tudo nesta aba:</p>
    <div class="bots">
      <label class="field">
        <span>Dificuldade dos bots</span>
        <select v-model="difficulty" name="bot-difficulty">
          <option v-for="level in BOT_DIFFICULTIES" :key="level" :value="level">
            {{ BOT_DIFFICULTY_LABELS[level] }}
          </option>
        </select>
      </label>
      <button
        data-testid="quick-match-bot-fugitive"
        class="button"
        type="button"
        :disabled="busy || !settings.mapId"
        @click="againstBots('detective')"
      >
        Contra o bot fugitivo
      </button>
      <button
        data-testid="quick-match-bot-detectives"
        class="button"
        type="button"
        :disabled="busy || !settings.mapId"
        @click="againstBots('fugitive')"
      >
        Contra bots detetives
      </button>
    </div>
  </section>
</template>

<style scoped>
.quick {
  display: grid;
  gap: 0.6rem;
  border-style: dashed;
  border-top: 5px solid var(--sun);
}

.quick h2 {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 1.3rem;
}

.chip {
  display: grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  border-radius: 10px;
  background: linear-gradient(120deg, #c2417a, #a4471c);
  color: #fff;
  font-size: 1rem;
}

.quick p {
  margin: 0;
}

.small {
  font-size: 0.85rem;
}

.bots {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
}

.bots .field {
  grid-column: 1 / -1;
}
</style>
