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
import AppIcon from '../ui/AppIcon.vue'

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

/** A inicial do apelido, no avatar do jogador. */
const initial = (nickname: string) => nickname.trim().charAt(0).toLocaleUpperCase('pt-BR') || '?'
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
      <div class="room-id">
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
        <h2>
          <span class="chip players-chip" aria-hidden="true"><AppIcon name="players" /></span
          >Jogadores
        </h2>
        <ul data-testid="players" class="players">
          <li
            v-for="player in room.players"
            :key="player.id"
            :class="{ offline: !player.connected && !player.bot, bot: player.bot }"
          >
            <span class="avatar" :class="player.role ?? 'none'" aria-hidden="true">
              {{ initial(player.nickname) }}
              <span v-if="!player.bot" class="dot" :class="{ on: player.connected }"></span>
            </span>
            <span class="name">
              {{ player.nickname }}
              <small v-if="player.id === store.seat?.playerId">(você)</small>
              <small v-if="player.id === room.hostId" class="badge">anfitrião</small>
              <small v-if="player.bot" class="badge bot-badge">{{ botBadge(player.bot) }}</small>
            </span>
            <span class="role">
              <span class="role-name" :class="player.role ?? 'none'">
                {{ player.role ? ROLE_LABELS[player.role] : 'sem papel' }}
              </span>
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
            class="button role-button"
            :class="option.role"
            type="button"
            :aria-pressed="store.me?.role === option.role"
            :disabled="store.busy"
            @click="toggleRole(option.role)"
          >
            <AppIcon :name="option.role" />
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
        <h2>
          <span class="chip match-chip" aria-hidden="true"><AppIcon name="ticket" /></span>Partida
        </h2>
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
            <AppIcon name="play" />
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
  max-width: 62rem;
  margin: 0 auto;
  padding: 2.5rem 1.25rem 4rem;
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
  margin: 0 0 0.3rem;
  font-size: 0.8rem;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--rose);
}

.code {
  display: inline-block;
  padding: 0.3rem 1rem 0.35rem 1.15rem;
  border-radius: 16px;
  background: var(--gradient);
  color: #fff;
  font-size: 2.3rem;
  letter-spacing: 0.14em;
  font-variant-numeric: tabular-nums;
  box-shadow: 0 6px 18px rgb(52 70 168 / 28%);
}

.invite {
  display: flex;
  flex: 1;
  gap: 0.5rem;
  align-items: end;
  max-width: 30rem;
}

.invite .field {
  flex: 1;
}

.columns {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(19rem, 1fr));
  gap: 1.25rem;
  align-items: start;
}

.card {
  display: grid;
  gap: 0.9rem;
}

.columns > .card:first-child {
  border-top: 5px solid var(--violet);
}

.columns > .card:last-child {
  border-top: 5px solid var(--teal);
}

h2 {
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

.players-chip {
  background: linear-gradient(120deg, #6a3fb0, #a83a78);
}

.match-chip {
  background: var(--gradient-cool);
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
  grid-template-columns: 2.2rem 1fr auto;
  gap: 0.6rem;
  align-items: center;
  padding: 0.4rem 0.6rem;
  border-radius: var(--radius);
  background: #fff;
  box-shadow: inset 0 0 0 1px var(--line);
}

.players li.offline {
  color: var(--ink-soft);
}

.avatar {
  position: relative;
  display: grid;
  place-items: center;
  width: 2.2rem;
  height: 2.2rem;
  border-radius: 999px;
  background: #8a95a0;
  color: #fff;
  font-weight: 800;
}

.avatar.fugitive {
  background: var(--gradient-warm);
}

.avatar.detective {
  background: var(--gradient);
}

.dot {
  position: absolute;
  right: -1px;
  bottom: -1px;
  width: 0.75rem;
  height: 0.75rem;
  border: 2px solid #fff;
  border-radius: 999px;
  background: #9aa3ab;
}

.dot.on {
  background: #2f9e6e;
}

.offline .avatar {
  opacity: 0.6;
}

.name small {
  margin-left: 0.3rem;
  color: var(--ink-soft);
}

.badge {
  padding: 0.05rem 0.45rem;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent) !important;
  font-weight: 700;
}

.bot-badge {
  background: var(--violet-soft);
  color: var(--violet) !important;
}

.role {
  display: flex;
  gap: 0.4rem;
  align-items: center;
  font-size: 0.8rem;
  font-weight: 700;
}

.role-name {
  padding: 0.1rem 0.55rem;
  border-radius: 999px;
  background: var(--paper);
  color: var(--ink-soft);
}

.role-name.fugitive {
  background: var(--warn-soft);
  color: var(--warn);
}

.role-name.detective {
  background: var(--accent-soft);
  color: var(--accent);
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

.role-button {
  min-height: 3rem;
  font-size: 1rem;
}

.role-button.fugitive {
  color: var(--warn);
}

.role-button.detective {
  color: var(--accent);
}

.role-button.fugitive[aria-pressed='true'] {
  border-color: transparent;
  background: var(--gradient-warm);
  color: #fff;
}

.role-button.detective[aria-pressed='true'] {
  border-color: transparent;
  background: var(--gradient);
  color: #fff;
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
  padding: 0.6rem 0.7rem;
  border-radius: var(--radius);
  background: var(--teal-soft);
  font-weight: 700;
  cursor: pointer;
}

.check input {
  width: 1.1rem;
  height: 1.1rem;
  margin-top: 0.15rem;
  accent-color: var(--teal);
}

.check small {
  display: block;
  font-weight: 400;
}

.start {
  min-height: 3.2rem;
  font-size: 1.1rem;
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
  font-weight: 700;
}
</style>
