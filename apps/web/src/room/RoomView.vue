<script setup lang="ts">
import { ROOM_LIMITS } from '@foragido/domain'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import type { ClientError } from '../api/http'
import GameScreen from '../game/GameScreen.vue'
import { errorMessage } from '../i18n/pt-BR'
import LobbyPanel from '../lobby/LobbyPanel.vue'
import { useRoomStore } from '../stores/room'

const route = useRoute()
const router = useRouter()
const store = useRoomStore()

const code = computed(() => String(route.params.code ?? '').toUpperCase())
const needsSeat = ref(false)
const nickname = ref('')
const joining = ref(false)
const joinError = ref<ClientError | null>(null)

function enter(): void {
  needsSeat.value = store.enter(code.value) === 'needs-seat'
  // `?retomar`: a aba foi aberta para continuar a vaga que este navegador guardou (a partida
  // rápida abre a aba do fugitivo assim). O endereço volta a ser o link da sala.
  if (!('retomar' in route.query)) return
  if (needsSeat.value && store.resumable) resume()
  void router.replace({ query: {} })
}

watch(code, enter, { immediate: true })
onBeforeUnmount(() => {
  store.leave()
})

async function join(): Promise<void> {
  joining.value = true
  joinError.value = null
  const joined = await store.joinRoom(code.value, nickname.value)
  joining.value = false
  if (joined.ok) enter()
  else joinError.value = joined.error
}

function resume(): void {
  store.resume()
  needsSeat.value = false
}

const connectionNotice = computed(() => {
  if (store.status === 'connecting') return 'Conectando…'
  if (store.status === 'reconnecting')
    return 'Reconectando… seus lances ficam guardados no servidor.'
  return null
})
const inGame = computed(
  () => store.room !== null && store.room.status !== 'lobby' && store.game !== null,
)
</script>

<template>
  <main data-testid="room" class="room" :class="{ playing: inGame }">
    <p v-if="connectionNotice && !needsSeat" data-testid="connection" class="connection">
      {{ connectionNotice }}
    </p>

    <section v-if="store.status === 'unauthorized'" class="card gate">
      <h1>Sala {{ code }}</h1>
      <p class="alert" role="alert">
        {{ errorMessage(store.error ?? { code: 'invalid-session' }) }}
      </p>
      <RouterLink class="button" to="/">Voltar ao início</RouterLink>
    </section>

    <section v-else-if="needsSeat" class="gate">
      <form class="card join" aria-label="Entrar na sala" @submit.prevent="join">
        <h1>Sala {{ code }}</h1>
        <p class="muted">Escolha um apelido para entrar.</p>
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
        <p v-if="joinError" class="alert" role="alert">{{ errorMessage(joinError) }}</p>
        <button class="button primary" type="submit" :disabled="joining">Entrar na sala</button>
        <template v-if="store.resumable">
          <p class="muted or">ou, se você já estava nesta sala:</p>
          <button class="button" type="button" data-testid="resume" @click="resume">
            Continuar como {{ store.resumable.nickname }}
          </button>
        </template>
      </form>
      <RouterLink class="back" to="/">Voltar ao início</RouterLink>
    </section>

    <GameScreen v-else-if="inGame" />
    <LobbyPanel v-else-if="store.room" />

    <div v-if="store.error && store.status !== 'unauthorized'" class="toast" role="alert">
      <span>{{ errorMessage(store.error) }}</span>
      <button class="button" type="button" @click="store.dismissError()">Fechar</button>
    </div>
  </main>
</template>

<style scoped>
.room {
  min-height: 100dvh;
}

.connection {
  position: fixed;
  top: 0.75rem;
  left: 50%;
  z-index: 30;
  transform: translateX(-50%);
  margin: 0;
  padding: 0.35rem 0.9rem;
  border-radius: 999px;
  background: var(--ink);
  color: var(--paper);
  font-size: 0.85rem;
  font-weight: 600;
}

.gate {
  display: grid;
  gap: 1rem;
  max-width: 26rem;
  margin: 0 auto;
  padding: 4rem 1rem;
}

.join {
  display: grid;
  gap: 0.9rem;
}

.or {
  margin: 0.25rem 0 -0.4rem;
  font-size: 0.85rem;
}

.back {
  justify-self: center;
  color: var(--ink-soft);
}

.toast {
  position: fixed;
  bottom: 1rem;
  left: 50%;
  z-index: 40;
  display: flex;
  gap: 0.75rem;
  align-items: center;
  max-width: min(34rem, calc(100vw - 2rem));
  padding: 0.6rem 0.6rem 0.6rem 1rem;
  transform: translateX(-50%);
  border-radius: var(--radius);
  background: var(--warn-soft);
  color: var(--warn);
  font-weight: 600;
  box-shadow: var(--shadow);
}
</style>
