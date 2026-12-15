<script setup lang="ts">
import { BASE_RULES, ROOM_DEFAULTS, ROOM_LIMITS } from '@foragido/domain'
import type { MapSummary } from '@foragido/contracts'
import { computed, defineAsyncComponent, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import type { ClientError } from '../api/http'
import { errorMessage, mapOptionLabel } from '../i18n/pt-BR'
import { useServices } from '../services'
import { useRoomStore } from '../stores/room'
import AppIcon from '../ui/AppIcon.vue'
import { ticketColor, ticketIcon } from '../ui/icons'
import TransportBadge from '../ui/TransportBadge.vue'
import HeroArt from './HeroArt.vue'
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

/** Os bilhetes do jogo, iguais em toda cidade: o resumo das regras na abertura. */
const TICKETS = [
  { ticket: 'taxi', text: 'Táxi' },
  { ticket: 'bus', text: 'Ônibus' },
  { ticket: 'metro', text: 'Metrô' },
  { ticket: 'black', text: 'Preto: esconde o transporte' },
] as const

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
      <div class="intro">
        <p class="brand">
          <span class="logo" aria-hidden="true"><AppIcon name="fugitive" /></span>
          <span class="kicker">Perseguição pela cidade</span>
        </p>
        <h1>Foragido</h1>
        <div class="stripe" aria-hidden="true"></div>
        <p class="tagline">
          Um fugitivo cruza a cidade às escondidas. Os detetives só sabem que bilhete ele usou, e de
          vez em quando onde ele foi visto. Encurralem-no antes que a última rodada acabe.
        </p>
        <ul class="tickets" aria-label="Bilhetes do jogo">
          <li v-for="item in TICKETS" :key="item.ticket">
            <TransportBadge :icon="ticketIcon(item.ticket)" :color="ticketColor(item.ticket)" />
            {{ item.text }}
          </li>
        </ul>
      </div>
      <HeroArt class="art" />
    </header>

    <div class="forms">
      <form class="card create" aria-label="Criar sala" @submit.prevent="create">
        <h2>
          <span class="chip" aria-hidden="true"><AppIcon name="play" /></span>Criar sala
        </h2>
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
        <label class="field">
          <span>Mapa</span>
          <select v-model="mapId" name="map" required>
            <option v-for="map in maps" :key="map.id" :value="map.id">
              {{ mapOptionLabel(map) }}
            </option>
          </select>
        </label>
        <p class="muted hint">O mapa acompanha o número de detetives, mas você pode trocar.</p>
        <p v-if="mapsError" class="alert" role="alert">{{ errorMessage(mapsError) }}</p>
        <p v-if="createError" class="alert" role="alert">{{ errorMessage(createError) }}</p>
        <button class="button primary big" type="submit" :disabled="creating">Criar sala</button>
      </form>

      <form class="card join" aria-label="Entrar numa sala" @submit.prevent="join">
        <h2>
          <span class="chip" aria-hidden="true"><AppIcon name="arrow" /></span>Entrar numa sala
        </h2>
        <p class="muted">Use o código ou o link que o anfitrião mandou.</p>
        <label class="field">
          <span>Código da sala</span>
          <input
            v-model="code"
            class="code"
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
  max-width: 64rem;
  margin: 0 auto;
  padding: 2.5rem 1.25rem 4rem;
}

.hero {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 2rem;
  align-items: center;
  margin-bottom: 2.25rem;
}

.brand {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin: 0 0 0.6rem;
}

.logo {
  display: grid;
  place-items: center;
  width: 2.4rem;
  height: 2.4rem;
  border-radius: 12px;
  background: var(--gradient-warm);
  color: #fff;
  font-size: 1.3rem;
  box-shadow: 0 4px 12px rgb(164 71 28 / 30%);
}

.kicker {
  font-size: 0.8rem;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--rose);
}

.hero h1 {
  font-size: clamp(2.8rem, 8vw, 4.4rem);
  font-weight: 900;
  letter-spacing: -0.04em;
  color: var(--accent-deep);
}

.stripe {
  width: 9rem;
  height: 0.45rem;
  margin: 0.6rem 0 0;
  border-radius: 999px;
  background: var(--stripe);
}

.tagline {
  max-width: 34rem;
  margin: 1rem 0 1.25rem;
  font-size: 1.08rem;
  color: var(--ink-soft);
}

.tickets {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.tickets li {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.25rem 0.75rem 0.25rem 0.3rem;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--card);
  font-size: 0.85rem;
  font-weight: 700;
  box-shadow: 0 1px 2px rgb(30 42 51 / 6%);
}

.forms {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(19rem, 1fr));
  gap: 1.25rem;
  align-items: start;
}

form {
  display: grid;
  gap: 0.9rem;
}

form h2 {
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
  color: #fff;
  font-size: 1rem;
}

.create {
  border-top: 5px solid var(--accent);
}

.create .chip {
  background: var(--gradient);
}

.join {
  border-top: 5px solid var(--teal);
}

.join .chip {
  background: var(--gradient-cool);
}

.join .muted {
  margin: 0;
}

.code {
  font-size: 1.2rem;
  font-weight: 800;
  letter-spacing: 0.2em;
  text-transform: uppercase;
}

.row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}

.hint {
  margin: -0.4rem 0 0;
  font-size: 0.8rem;
}

.big {
  min-height: 2.9rem;
  font-size: 1.05rem;
}

@media (max-width: 760px) {
  .hero {
    grid-template-columns: minmax(0, 1fr);
  }

  .art {
    max-width: 26rem;
  }
}
</style>
