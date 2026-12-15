<script setup lang="ts">
import { TICKET_TYPES, type TicketType } from '@foragido/domain'
import { computed } from 'vue'
import { pieceLabel, TICKET_LABELS } from '../i18n/pt-BR'
import { useRoomStore } from '../stores/room'
import { ticketColor, ticketIcon } from '../ui/icons'
import TransportBadge from '../ui/TransportBadge.vue'
import { pieceColor } from './pieces'

const store = useRoomStore()
const view = computed(() => store.view)
const transports = computed(() => store.city?.map.transports ?? [])

const BASIC: readonly TicketType[] = TICKET_TYPES.filter((ticket) => ticket !== 'black')

const nickname = (playerId: string) =>
  store.room?.players.find((player) => player.id === playerId)?.nickname ?? '—'

const badge = (ticket: TicketType) => ({
  icon: ticketIcon(ticket, transports.value),
  color: ticketColor(ticket, transports.value),
})
</script>

<template>
  <div v-if="view" data-testid="tickets" class="tickets">
    <section class="holder fugitive">
      <h3><span class="mark" aria-hidden="true"></span>Fugitivo</h3>
      <dl>
        <div v-for="ticket in TICKET_TYPES" :key="ticket" class="count">
          <dt>
            <TransportBadge v-bind="badge(ticket)" />
            <span>{{ TICKET_LABELS[ticket] }}</span>
          </dt>
          <dd>{{ view.fugitive.tickets[ticket] }}</dd>
        </div>
        <div class="count">
          <dt>
            <TransportBadge icon="double" color="var(--warn)" />
            <span>Movimentos duplos</span>
          </dt>
          <dd>{{ view.fugitive.doubleMoves }}</dd>
        </div>
      </dl>
    </section>
    <section
      v-for="(piece, index) in view.pieces"
      :key="piece.id"
      class="holder"
      :class="{ mine: view.controlledPieces.includes(piece.id) }"
      :style="{ '--holder': pieceColor(piece.kind, index) }"
    >
      <h3>
        <span class="mark" aria-hidden="true"></span>{{ pieceLabel(piece.id) }}
        <small>{{ nickname(piece.controller) }}</small>
      </h3>
      <p v-if="piece.tickets === 'unlimited'" class="unlimited">Bilhetes ilimitados</p>
      <dl v-else>
        <div v-for="ticket in BASIC" :key="ticket" class="count">
          <dt>
            <TransportBadge v-bind="badge(ticket)" />
            <span>{{ TICKET_LABELS[ticket] }}</span>
          </dt>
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
  --holder: var(--accent);

  padding: 0.65rem 0.75rem;
  border-left: 5px solid var(--holder);
  border-radius: 12px;
  background: #fff;
  box-shadow: inset 0 0 0 1px var(--line);
}

.holder.mine {
  background: var(--accent-soft);
}

.fugitive {
  --holder: var(--warn);

  background: var(--warn-soft);
}

h3 {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin-bottom: 0.5rem;
  font-size: 0.9rem;
}

.mark {
  width: 0.7rem;
  height: 0.7rem;
  border-radius: 999px;
  background: var(--holder);
}

.fugitive .mark {
  border-radius: 2px;
  transform: rotate(45deg);
}

h3 small {
  font-weight: 500;
  color: var(--ink-soft);
}

dl {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
  gap: 0.35rem 0.75rem;
  margin: 0;
}

.count {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
}

dt {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  min-width: 0;
  font-size: 0.8rem;
  color: var(--ink-soft);
}

dt :deep(.badge) {
  width: 1.5rem;
  height: 1.5rem;
  font-size: 0.8rem;
}

dd {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.unlimited {
  margin: 0;
  font-size: 0.85rem;
}
</style>
