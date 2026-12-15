<script setup lang="ts">
import { BASE_RULES, ROOM_DEFAULTS, ROOM_LIMITS } from '@foragido/domain'
import type { MapSummary } from '@foragido/contracts'
import { computed, defineAsyncComponent, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import type { ClientError } from '../api/http'
import { errorMessage, mapOptionLabel } from '../i18n/pt-BR'
import { useServices } from '../services'
import { useRoomStore } from '../stores/room'
import { mapForDetectives } from './map-choice'

const router = useRouter()
const { api } = useServices()
const store = useRoomStore()

const maps = ref<MapSummary[]>([])
const mapsError = ref<ClientError | null>(null)

const nickname = ref('')
const mapId = ref('')
const detectives = ref(BASE_RULES.detectives.min)
const police = ref(0)
const creating = ref(false)
const createError = ref<ClientError | null>(null)

const code = ref('')

// Só em desenvolvimento: no build de produção a condição vira `false` e o cartão some do pacote.
const QuickMatchCard = import.meta.env.DEV
  ? defineAsyncComponent(() => import('../dev/QuickMatchCard.vue'))
  : null
// O assistente e o tempo por vez começam com os padrões; o anfitrião muda no lobby.
const settings = computed(() => ({
  mapId: mapId.value,
  detectives: detectives.value,
  police: police.value,
  ...ROOM_DEFAULTS,
}))

onMounted(async () => {
  const listed = await api.listMaps()
  if (!listed.ok) {
    mapsError.value = listed.error
    return
  }
  maps.value = listed.value
  mapId.value = mapForDetectives(listed.value, detectives.value, '')
})

// O mapa acompanha o número de detetives (ADR-0010); escolher o mapa à mão não mexe neles.
watch(detectives, (count) => {
  mapId.value = mapForDetectives(maps.value, count, mapId.value)
})

async function create(): Promise<void> {
  creating.value = true
  createError.value = null
  const created = await store.createRoom(nickname.value, settings.value)
  creating.value = false
  if (!created.ok) {
    createError.value = created.error
    return
  }
  await router.push({ name: 'room', params: { code: created.value } })
}

async function join(): Promise<void> {
  const normalized = code.value.trim().toUpperCase()
  if (normalized) await router.push({ name: 'room', params: { code: normalized } })
}
</script>

<template>
  <main class="home">
    <header class="hero">
      <h1>Foragido</h1>
      <p class="tagline">
        Um fugitivo cruza a cidade às escondidas. Os detetives só sabem que bilhete ele usou, e de
        vez em quando onde ele foi visto. Encurralem-no antes que a última rodada acabe.
      </p>
    </header>

    <div class="forms">
      <form class="card" aria-label="Criar sala" @submit.prevent="create">
        <h2>Criar sala</h2>
        <label class="field">
          <span>Seu apelido</span>
          <input
            v-model="nickname"
            name="nickname"
            autocomplete="nickname"
            :maxlength="ROOM_LIMITS.nickname.max"
            required
          />
        </label>
        <label class="field">
          <span>Mapa</span>
          <select v-model="mapId" name="map" required>
            <option v-for="map in maps" :key="map.id" :value="map.id">
              {{ mapOptionLabel(map) }}
            </option>
          </select>
        </label>
        <div class="row">
          <label class="field">
            <span>Detetives</span>
            <input
              v-model.number="detectives"
              name="detectives"
              type="number"
              :min="BASE_RULES.detectives.min"
              :max="BASE_RULES.detectives.max"
              required
            />
          </label>
          <label class="field">
            <span>Policiais</span>
            <input
              v-model.number="police"
              name="police"
              type="number"
              min="0"
              :max="ROOM_LIMITS.maxPolice"
              required
            />
          </label>
        </div>
        <p v-if="mapsError" class="alert" role="alert">{{ errorMessage(mapsError) }}</p>
        <p v-if="createError" class="alert" role="alert">{{ errorMessage(createError) }}</p>
        <button class="button primary" type="submit" :disabled="creating">Criar sala</button>
      </form>

      <form class="card" aria-label="Entrar numa sala" @submit.prevent="join">
        <h2>Entrar numa sala</h2>
        <p class="muted">Use o código ou o link que o anfitrião mandou.</p>
        <label class="field">
          <span>Código da sala</span>
          <input
            v-model="code"
            name="code"
            autocomplete="off"
            autocapitalize="characters"
            spellcheck="false"
            :maxlength="ROOM_LIMITS.code.length + 2"
            required
          />
        </label>
        <button class="button" type="submit">Entrar</button>
      </form>

      <component :is="QuickMatchCard" v-if="QuickMatchCard" :settings="settings" />
    </div>
  </main>
</template>

<style scoped>
.home {
  max-width: 56rem;
  margin: 0 auto;
  padding: 3rem 1rem 4rem;
}

.hero h1 {
  font-size: clamp(2.4rem, 7vw, 3.6rem);
  letter-spacing: -0.03em;
  color: var(--accent);
}

.tagline {
  max-width: 38rem;
  margin: 0.75rem 0 2rem;
  font-size: 1.05rem;
  color: var(--ink-soft);
}

.forms {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));
  gap: 1.25rem;
  align-items: start;
}

form {
  display: grid;
  gap: 0.9rem;
}

.row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}
</style>
