<script setup lang="ts">
import type { MapSummary, RoomSettingsDto } from '@foragido/contracts'
import {
  BASE_RULES,
  BOT_DIFFICULTIES,
  ROOM_LIMITS,
  TURN_SECONDS,
  type BotDifficulty,
} from '@foragido/domain'
import { computed, onMounted, ref, watch } from 'vue'
import { mapForDetectives } from '../home/map-choice'
import { BOT_DIFFICULTY_LABELS, botBadge, mapOptionLabel, turnSecondsLabel } from '../i18n/pt-BR'
import { useServices } from '../services'
import { useRoomStore } from '../stores/room'

const store = useRoomStore()
const { api } = useServices()

const maps = ref<MapSummary[]>([])
const copied = ref(false)

const room = computed(() => store.room)
const host = computed(() => room.value?.players.find((player) => player.id === room.value?.hostId))
const inviteLink = computed(() => `${window.location.origin}/sala/${room.value?.code ?? ''}`)
const mapName = computed(() => {
  const mapId = room.value?.settings.mapId
  return maps.value.find((map) => map.id === mapId)?.name ?? store.city?.map.name ?? mapId
})
const detectivePlayers = computed(
  () => room.value?.players.filter((player) => player.role === 'detective').length ?? 0,
)

/** O bot sugerido fica com o papel que falta: o fugitivo, se ninguém o escolheu. */
const missingRole = computed(() =>
  room.value?.players.some((player) => player.role === 'fugitive') ? 'detective' : 'fugitive',
)
const botRole = ref<'fugitive' | 'detective'>(missingRole.value)
const botDifficulty = ref<BotDifficulty>('hard')
watch(missingRole, (role) => {
  botRole.value = role
})

const ROLES = [
  { role: 'fugitive', label: 'Fugitivo' },
  { role: 'detective', label: 'Detetive' },
] as const
const ROLE_LABELS: Readonly<Record<string, string>> = {
  fugitive: 'Fugitivo',
  detective: 'Detetive',
}

onMounted(async () => {
  const listed = await api.listMaps()
  if (listed.ok) maps.value = listed.value
})

function toggleRole(role: 'fugitive' | 'detective'): void {
  void store.chooseRole(store.me?.role === role ? null : role)
}

function change(field: keyof RoomSettingsDto, event: Event): void {
  const settings = room.value?.settings
  const target = event.target
  if (!settings || !(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) {
    return
  }
  const value =
    field === 'mapId'
      ? target.value
      : field === 'deduction' && target instanceof HTMLInputElement
        ? target.checked
        : Number(target.value)
  const next = { ...settings, [field]: value }
  // O mapa acompanha o número de detetives (ADR-0010), na mesma atualização.
  if (field === 'detectives') next.mapId = mapForDetectives(maps.value, next.detectives, next.mapId)
  void store.updateSettings(next)
}

function addBot(): void {
  void store.addBot(botRole.value, botDifficulty.value)
}

async function copyInvite(): Promise<void> {
  try {
    await navigator.clipboard.writeText(inviteLink.value)
    copied.value = true
  } catch {
    copied.value = false
  }
}
</script>

<template>
  <section v-if="room" data-testid="lobby" class="lobby">
    <header class="top">
      <div>
        <p class="eyebrow">Sala</p>
        <h1 class="code">{{ room.code }}</h1>
      </div>
      <div class="invite">
        <label class="field">
          <span>Link de convite</span>
          <input
            data-testid="invite-link"
            :value="inviteLink"
            readonly
            @focus="($event.target as HTMLInputElement).select()"
          />
        </label>
        <button class="button" type="button" @click="copyInvite">
          {{ copied ? 'Copiado!' : 'Copiar link' }}
        </button>
      </div>
    </header>

    <div class="columns">
      <section class="card">
        <h2>Jogadores</h2>
        <ul data-testid="players" class="players">
          <li
            v-for="player in room.players"
            :key="player.id"
            :class="{ offline: !player.connected && !player.bot, bot: player.bot }"
          >
            <span v-if="player.bot" class="presence" aria-hidden="true">◆</span>
            <span v-else class="presence" :aria-label="player.connected ? 'online' : 'offline'">
              {{ player.connected ? '●' : '○' }}
            </span>
            <span class="name">
              {{ player.nickname }}
              <small v-if="player.id === store.seat?.playerId">(você)</small>
              <small v-if="player.id === room.hostId" class="badge">anfitrião</small>
              <small v-if="player.bot" class="badge bot-badge">{{ botBadge(player.bot) }}</small>
            </span>
            <span class="role">
              {{ player.role ? ROLE_LABELS[player.role] : 'sem papel' }}
              <button
                v-if="player.bot && store.isHost"
                class="remove"
                type="button"
                :aria-label="`Tirar ${player.nickname}`"
                :disabled="store.busy"
                @click="store.removeBot(player.id)"
              >
                ✕
              </button>
            </span>
            <span v-if="!player.bot" class="visually-hidden">
              {{ player.connected ? 'online' : 'offline' }}
            </span>
          </li>
        </ul>

        <h3>Seu papel</h3>
        <div data-testid="roles" class="roles">
          <button
            v-for="option in ROLES"
            :key="option.role"
            class="button"
            type="button"
            :aria-pressed="store.me?.role === option.role"
            :disabled="store.busy"
            @click="toggleRole(option.role)"
          >
            {{ option.label }}
          </button>
        </div>
        <p class="muted hint">
          Um jogador é o fugitivo. Os detetives ({{ detectivePlayers }} de
          {{ room.settings.detectives }} vagas) dividem as peças entre si.
        </p>

        <form
          v-if="store.isHost"
          class="add-bot"
          aria-label="Adicionar bot"
          @submit.prevent="addBot"
        >
          <h3>Bots</h3>
          <p class="muted hint">
            Um bot ocupa uma vaga e joga sozinho. Os bots detetives só sabem o que os detetives
            sabem.
          </p>
          <div class="row">
            <label class="field">
              <span>Papel do bot</span>
              <select v-model="botRole" name="bot-role">
                <option v-for="option in ROLES" :key="option.role" :value="option.role">
                  {{ option.label }}
                </option>
              </select>
            </label>
            <label class="field">
              <span>Dificuldade</span>
              <select v-model="botDifficulty" name="bot-difficulty">
                <option v-for="level in BOT_DIFFICULTIES" :key="level" :value="level">
                  {{ BOT_DIFFICULTY_LABELS[level] }}
                </option>
              </select>
            </label>
          </div>
          <button class="button" type="submit" :disabled="store.busy">Adicionar bot</button>
        </form>
      </section>

      <section class="card">
        <h2>Partida</h2>
        <div v-if="store.isHost" data-testid="settings" class="settings">
          <label class="field">
            <span>Mapa</span>
            <select name="map" :value="room.settings.mapId" @change="change('mapId', $event)">
              <option v-for="map in maps" :key="map.id" :value="map.id">
                {{ mapOptionLabel(map) }}
              </option>
            </select>
          </label>
          <div class="row">
            <label class="field">
              <span>Detetives</span>
              <input
                name="detectives"
                type="number"
                :min="BASE_RULES.detectives.min"
                :max="BASE_RULES.detectives.max"
                :value="room.settings.detectives"
                @change="change('detectives', $event)"
              />
            </label>
            <label class="field">
              <span>Policiais</span>
              <input
                name="police"
                type="number"
                min="0"
                :max="ROOM_LIMITS.maxPolice"
                :value="room.settings.police"
                @change="change('police', $event)"
              />
            </label>
          </div>
          <label class="field">
            <span>Tempo por vez</span>
            <select
              name="turn-seconds"
              :value="room.settings.turnSeconds"
              @change="change('turnSeconds', $event)"
            >
              <option v-for="seconds in TURN_SECONDS" :key="seconds" :value="seconds">
                {{ turnSecondsLabel(seconds) }}
              </option>
            </select>
          </label>
          <label class="check">
            <input
              name="deduction"
              type="checkbox"
              :checked="room.settings.deduction"
              @change="change('deduction', $event)"
            />
            <span>
              Assistente de dedução
              <small class="muted">mostra onde o fugitivo pode estar</small>
            </span>
          </label>
          <button
            data-testid="start"
            class="button primary start"
            type="button"
            :disabled="store.busy"
            @click="store.start()"
          >
            Iniciar partida
          </button>
        </div>
        <div v-else data-testid="settings" class="settings">
          <dl class="summary">
            <dt>Mapa</dt>
            <dd>{{ mapName }}</dd>
            <dt>Detetives</dt>
            <dd>{{ room.settings.detectives }}</dd>
            <dt>Policiais</dt>
            <dd>{{ room.settings.police }}</dd>
            <dt>Tempo por vez</dt>
            <dd>{{ turnSecondsLabel(room.settings.turnSeconds) }}</dd>
            <dt>Assistente de dedução</dt>
            <dd>{{ room.settings.deduction ? 'Ligado' : 'Desligado' }}</dd>
          </dl>
          <p class="muted">Aguardando {{ host?.nickname ?? 'o anfitrião' }} iniciar a partida.</p>
        </div>
      </section>
    </div>
  </section>
</template>

<style scoped>
.lobby {
  max-width: 60rem;
  margin: 0 auto;
  padding: 2.5rem 1rem 4rem;
}

.top {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem 2rem;
  align-items: end;
  justify-content: space-between;
  margin-bottom: 1.5rem;
}

.eyebrow {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ink-soft);
}

.code {
  font-size: 2.4rem;
  letter-spacing: 0.12em;
  font-variant-numeric: tabular-nums;
}

.invite {
  display: flex;
  flex: 1;
  gap: 0.5rem;
  align-items: end;
  max-width: 28rem;
}

.invite .field {
  flex: 1;
}

.columns {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr));
  gap: 1.25rem;
  align-items: start;
}

.card {
  display: grid;
  gap: 0.9rem;
}

h3 {
  font-size: 0.95rem;
  margin-top: 0.4rem;
}

.players {
  display: grid;
  gap: 0.4rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.players li {
  display: grid;
  grid-template-columns: 1.2rem 1fr auto;
  align-items: center;
  padding: 0.45rem 0.6rem;
  border-radius: var(--radius);
  background: var(--paper);
}

.players li.offline {
  color: var(--ink-soft);
}

.presence {
  color: var(--ok);
}

.offline .presence {
  color: var(--ink-soft);
}

.name small {
  margin-left: 0.3rem;
  color: var(--ink-soft);
}

.badge {
  padding: 0.05rem 0.4rem;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent) !important;
  font-weight: 600;
}

.role {
  display: flex;
  gap: 0.4rem;
  align-items: center;
  font-size: 0.85rem;
  font-weight: 600;
}

.bot .presence {
  color: var(--accent);
}

.bot-badge {
  background: var(--paper-strong);
}

.remove {
  padding: 0.1rem 0.45rem;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: transparent;
  color: var(--ink-soft);
  font: inherit;
  cursor: pointer;
}

.remove:hover:not(:disabled) {
  color: var(--ink);
}

.add-bot {
  display: grid;
  gap: 0.6rem;
}

.roles {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
}

.hint {
  margin: 0;
  font-size: 0.85rem;
}

.settings {
  display: grid;
  gap: 0.9rem;
}

.row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}

.check {
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  font-weight: 600;
  cursor: pointer;
}

.check input {
  width: 1.1rem;
  height: 1.1rem;
  margin-top: 0.15rem;
  accent-color: var(--accent);
}

.check small {
  display: block;
  font-weight: 400;
}

.start {
  min-height: 3rem;
  font-size: 1.05rem;
}

.summary {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0.35rem 1rem;
  margin: 0;
}

.summary dt {
  color: var(--ink-soft);
}

.summary dd {
  margin: 0;
  font-weight: 600;
}
</style>
