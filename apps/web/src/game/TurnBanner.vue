<script setup lang="ts">
import { computed } from 'vue'
import { COUNTDOWN_ALERT, endMessage, formatClock, pieceLabel } from '../i18n/pt-BR'
import { useRoomStore } from '../stores/room'
import AppIcon from '../ui/AppIcon.vue'
import { canDoubleMove } from './moves'
import { pieceColor } from './pieces'
import { useCountdown } from './useCountdown'

/** A partir de quanto tempo (ms) a contagem fica em destaque e avisa quem está jogando. */
const URGENT_MS = 10_000

const store = useRoomStore()
const view = computed(() => store.view)
const { remaining } = useCountdown(computed(() => view.value?.timer))
const urgent = computed(() => remaining.value !== null && remaining.value <= URGENT_MS)
/** Só quem está jogando a vez é avisado, uma vez, quando ela está acabando. */
const alert = computed(() => (urgent.value && store.turnPiece ? COUNTDOWN_ALERT : ''))

const nickname = (playerId: string | undefined) =>
  store.room?.players.find((player) => player.id === playerId)?.nickname

const turn = computed(() => {
  const current = view.value
  if (!current) return { text: '', mine: false }
  if (current.result) return { text: endMessage(current.result).title, mine: false }
  const mine = store.turnPiece
  if (mine?.kind === 'fugitive') {
    const leg = store.doubleMove ? (store.midway ? ' — 2º lance' : ' — 1º lance') : ''
    return { text: `Sua vez${leg}`, mine: true }
  }
  if (mine) return { text: `Sua vez: ${pieceLabel(mine.pieceId)}`, mine: true }
  const playing = current.turn
  if (playing?.actor === 'detective') {
    const controller = current.pieces.find((piece) => piece.id === playing.pieceId)?.controller
    const who = nickname(controller)
    return { text: `Vez de ${pieceLabel(playing.pieceId)}${who ? ` (${who})` : ''}`, mine: false }
  }
  const fugitive = nickname(store.room?.assignment?.fugitive)
  return { text: `Vez do fugitivo${fugitive ? ` (${fugitive})` : ''}`, mine: false }
})

const hint = computed(() => {
  if (!turn.value.mine) return null
  return store.midway
    ? 'Escolha a estação do 2º lance.'
    : 'Toque numa estação acesa e escolha o bilhete.'
})

const nextReveal = computed(() => {
  const current = view.value
  if (current?.status !== 'in-progress') return null
  const next = current.turn?.actor === 'fugitive' ? current.round : current.round + 1
  return current.revealRounds.find((round) => round >= next) ?? null
})

const showDouble = computed(() => store.turnPiece?.kind === 'fugitive')

/** A cor de quem joga a vez: a listra da faixa quando a vez é de outra pessoa. */
const turnColor = computed(() => {
  const current = view.value
  const playing = current?.turn
  if (!current || !playing || current.result) return 'var(--line)'
  if (playing.actor === 'fugitive') return 'var(--warn)'
  const index = current.pieces.findIndex((piece) => piece.id === playing.pieceId)
  return pieceColor(current.pieces[index]?.kind ?? 'detective', Math.max(index, 0))
})

/** A trilha das rodadas: as jogadas, a atual e as de aparição. Só decora; o texto diz o mesmo. */
const track = computed(() => {
  const current = view.value
  if (!current) return []
  return Array.from({ length: current.maxRounds }, (_, index) => {
    const round = index + 1
    return {
      round,
      done: round < current.round,
      now: round === current.round,
      reveal: current.revealRounds.includes(round),
    }
  })
})
</script>

<template>
  <div class="banner" :class="{ mine: turn.mine }" :style="{ '--turn': turnColor }">
    <div class="top">
      <p data-testid="turn" class="turn" aria-live="polite">{{ turn.text }}</p>
      <p
        v-if="remaining !== null"
        data-testid="countdown"
        class="clock"
        :class="{ urgent }"
        role="timer"
        aria-label="Tempo da vez"
      >
        <AppIcon name="clock" />
        {{ formatClock(remaining) }}
      </p>
    </div>
    <p data-testid="countdown-alert" class="visually-hidden" aria-live="assertive">{{ alert }}</p>
    <p v-if="hint" class="hint">{{ hint }}</p>
    <p v-if="view" data-testid="round" class="round">
      <span>Rodada {{ view.round }} de {{ view.maxRounds }}</span>
      <span v-if="nextReveal" class="next"
        ><AppIcon name="eye" /> Próxima aparição: rodada {{ nextReveal }}</span
      >
    </p>
    <ol
      v-if="track.length > 0"
      class="track"
      :style="{ '--rounds': track.length }"
      aria-hidden="true"
    >
      <li
        v-for="dot in track"
        :key="dot.round"
        :class="{ done: dot.done, now: dot.now, reveal: dot.reveal }"
      ></li>
    </ol>
    <div v-if="showDouble && view && view.role === 'fugitive'" class="actions">
      <button
        data-testid="double-move"
        class="button"
        type="button"
        :aria-pressed="store.doubleMove"
        :disabled="!store.doubleMove && !canDoubleMove(view)"
        @click="store.toggleDoubleMove()"
      >
        <AppIcon name="double" />
        <span
          >Movimento duplo <small>({{ view.fugitive.doubleMoves }} restantes)</small></span
        >
      </button>
      <button v-if="store.midway" class="button" type="button" @click="store.cancel()">
        Desfazer 1º lance
      </button>
    </div>
  </div>
</template>

<style scoped>
.banner {
  --turn: var(--line);

  display: grid;
  gap: 0.4rem;
  padding: 0.9rem 1rem 0.9rem 1.1rem;
  border: 1px solid var(--line);
  border-left: 6px solid var(--turn);
  border-radius: calc(var(--radius) * 1.4);
  background: var(--card);
  box-shadow: var(--shadow);
}

.banner.mine {
  border-color: transparent;
  background: var(--gradient);
  color: #fff;
  box-shadow: 0 8px 22px rgb(52 70 168 / 30%);
}

.top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.clock {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 0.3rem;
  margin: 0;
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
  background: var(--paper-strong);
  color: var(--ink);
  font-variant-numeric: tabular-nums;
  font-weight: 800;
}

.mine .clock {
  background: #fff;
  color: var(--accent-deep);
}

.clock.urgent,
.mine .clock.urgent {
  background: var(--warn);
  color: #fff;
  animation: beat 1s ease-in-out infinite;
}

@keyframes beat {
  50% {
    transform: scale(1.08);
  }
}

.turn {
  margin: 0;
  font-size: 1.1rem;
  font-weight: 800;
  line-height: 1.2;
}

.hint {
  margin: 0;
  font-size: 0.85rem;
  color: var(--ink-soft);
}

.mine .hint {
  color: #e8eaff;
}

.round {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1rem;
  margin: 0.15rem 0 0;
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--ink-soft);
}

.mine .round {
  color: #fff;
}

.next {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
}

.track {
  display: grid;
  grid-template-columns: repeat(var(--rounds), minmax(0, 0.6rem));
  gap: 0.18rem;
  margin: 0.15rem 0 0;
  padding: 0;
  list-style: none;
}

.track li {
  aspect-ratio: 1;
  border-radius: 999px;
  background: var(--paper-strong);
}

.track li.reveal {
  background: #f2c9b3;
}

.track li.done {
  background: var(--accent);
}

.track li.done.reveal {
  background: var(--warn);
}

.track li.now {
  box-shadow:
    0 0 0 2px var(--card),
    0 0 0 4px var(--accent);
}

.mine .track li {
  background: rgb(255 255 255 / 28%);
}

.mine .track li.reveal {
  background: #ffc7a8;
}

.mine .track li.done {
  background: #fff;
}

.mine .track li.now {
  box-shadow: 0 0 0 2px #fff;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.35rem;
}

.actions small {
  font-weight: 500;
  white-space: nowrap;
}
</style>
