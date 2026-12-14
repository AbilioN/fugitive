<script setup lang="ts">
import { TICKET_TYPES, type TicketType } from '@foragido/domain'
import { computed } from 'vue'
import { pieceLabel, TICKET_LABELS } from '../i18n/pt-BR'
import { useRoomStore } from '../stores/room'

const store = useRoomStore()
const view = computed(() => store.view)

const BASIC: readonly TicketType[] = TICKET_TYPES.filter((ticket) => ticket !== 'black')

const nickname = (playerId: string) =>
  store.room?.players.find((player) => player.id === playerId)?.nickname ?? '—'
</script>

<template>
  <div v-if="view" data-testid="tickets" class="tickets">
    <section class="holder fugitive">
      <h3>Fugitivo</h3>
      <dl>
        <div v-for="ticket in TICKET_TYPES" :key="ticket" class="count">
          <dt>{{ TICKET_LABELS[ticket] }}</dt>
          <dd>{{ view.fugitive.tickets[ticket] }}</dd>
        </div>
        <div class="count">
          <dt>Movimentos duplos</dt>
          <dd>{{ view.fugitive.doubleMoves }}</dd>
        </div>
      </dl>
    </section>
    <section
      v-for="piece in view.pieces"
      :key="piece.id"
      class="holder"
      :class="{ mine: view.controlledPieces.includes(piece.id) }"
    >
      <h3>
        {{ pieceLabel(piece.id) }} <small>{{ nickname(piece.controller) }}</small>
      </h3>
      <p v-if="piece.tickets === 'unlimited'" class="unlimited">Bilhetes ilimitados</p>
      <dl v-else>
        <div v-for="ticket in BASIC" :key="ticket" class="count">
          <dt>{{ TICKET_LABELS[ticket] }}</dt>
          <dd>{{ piece.tickets[ticket] }}</dd>
        </div>
      </dl>
    </section>
  </div>
</template>

<style scoped>
.tickets {
  display: grid;
  gap: 0.6rem;
}

.holder {
  padding: 0.6rem 0.75rem;
  border-radius: var(--radius);
  background: var(--paper);
}

.holder.mine {
  outline: 2px solid var(--accent-soft);
}

.fugitive {
  background: var(--warn-soft);
}

h3 {
  margin-bottom: 0.4rem;
  font-size: 0.9rem;
}

h3 small {
  margin-left: 0.3rem;
  font-weight: 500;
  color: var(--ink-soft);
}

dl {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(5.5rem, 1fr));
  gap: 0.3rem 0.75rem;
  margin: 0;
}

.count {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.4rem;
}

dt {
  font-size: 0.8rem;
  color: var(--ink-soft);
}

dd {
  margin: 0;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.unlimited {
  margin: 0;
  font-size: 0.85rem;
}
</style>
