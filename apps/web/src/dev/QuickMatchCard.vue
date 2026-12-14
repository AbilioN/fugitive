<script setup lang="ts">
import type { RoomSettingsDto } from '@foragido/contracts'
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import type { ClientError } from '../api/http'
import { errorMessage } from '../i18n/pt-BR'
import { useServices } from '../services'
import { QUICK_MATCH_PLAYERS, quickMatch } from './quick-match'

const props = defineProps<{ settings: RoomSettingsDto }>()

const services = useServices()
const router = useRouter()
const busy = ref(false)
const error = ref<ClientError | null>(null)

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
</script>

<template>
  <section class="card quick" aria-labelledby="quick-match-title">
    <h2 id="quick-match-title">Partida rápida</h2>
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
  </section>
</template>

<style scoped>
.quick {
  display: grid;
  gap: 0.6rem;
  border-style: dashed;
}

.quick p {
  margin: 0;
}

.small {
  font-size: 0.85rem;
}
</style>
