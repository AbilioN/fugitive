<script setup lang="ts">
import { computed } from 'vue'
import { endMessage, pieceLabel } from '../i18n/pt-BR'
import { useRoomStore } from '../stores/room'
import { canDoubleMove } from './moves'

const store = useRoomStore()
const view = computed(() => store.view)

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
</script>

<template>
  <div class="banner" :class="{ mine: turn.mine }">
    <p data-testid="turn" class="turn" aria-live="polite">{{ turn.text }}</p>
    <p v-if="hint" class="hint">{{ hint }}</p>
    <p v-if="view" data-testid="round" class="round">
      <span>Rodada {{ view.round }} de {{ view.maxRounds }}</span>
      <span v-if="nextReveal">Próxima aparição: rodada {{ nextReveal }}</span>
    </p>
    <div v-if="showDouble && view && view.role === 'fugitive'" class="actions">
      <button
        data-testid="double-move"
        class="button"
        type="button"
        :aria-pressed="store.doubleMove"
        :disabled="!store.doubleMove && !canDoubleMove(view)"
        @click="store.toggleDoubleMove()"
      >
        Movimento duplo
        <small>({{ view.fugitive.doubleMoves }} restantes)</small>
      </button>
      <button v-if="store.midway" class="button" type="button" @click="store.cancel()">
        Desfazer 1º lance
      </button>
    </div>
  </div>
</template>

<style scoped>
.banner {
  display: grid;
  gap: 0.35rem;
  padding: 1rem;
  border-radius: calc(var(--radius) * 1.4);
  background: var(--card);
  border: 1px solid var(--line);
}

.banner.mine {
  border-color: var(--accent);
  box-shadow: 0 0 0 2px var(--accent-soft);
}

.turn {
  margin: 0;
  font-size: 1.2rem;
  font-weight: 800;
}

.mine .turn {
  color: var(--accent);
}

.hint {
  margin: 0;
  font-size: 0.85rem;
  color: var(--ink-soft);
}

.round {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1rem;
  margin: 0.25rem 0 0;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--ink-soft);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.35rem;
}

.actions small {
  font-weight: 500;
}
</style>
