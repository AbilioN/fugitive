<script setup lang="ts">
import { computed } from 'vue'
import { TICKET_LABELS } from '../i18n/pt-BR'
import { useRoomStore } from '../stores/room'

const store = useRoomStore()

/** Uma linha por rodada: o bilhete usado, se foi aparição e, quando se sabe, a estação. */
const rows = computed(() => {
  const view = store.view
  if (!view) return []
  const entries = new Map(view.log.map((entry) => [entry.round, entry]))
  const path = new Map((view.fugitive.path ?? []).map((step) => [step.round, step.station]))
  return Array.from({ length: view.maxRounds }, (_, index) => {
    const round = index + 1
    const entry = entries.get(round)
    return {
      round,
      reveal: view.revealRounds.includes(round),
      ticket: entry ? TICKET_LABELS[entry.ticket] : null,
      ticketType: entry?.ticket ?? null,
      revealedAt: entry?.revealedAt ?? null,
      station: entry?.revealedAt ?? path.get(round) ?? null,
      current: round === view.round,
    }
  })
})
</script>

<template>
  <ol class="log">
    <li
      v-for="row in rows"
      :key="row.round"
      :data-testid="`log-round-${row.round}`"
      :class="{ 'reveal-round': row.reveal, played: row.ticket, current: row.current }"
    >
      <span class="round">{{ row.round }}</span>
      <span class="ticket" :class="row.ticketType">{{ row.ticket ?? '—' }}</span>
      <span class="station">
        <template v-if="row.station !== null">
          <span v-if="row.revealedAt !== null" class="seen">visto em</span>
          {{ row.station }}
        </template>
        <span v-else-if="row.reveal" class="eye" title="Rodada de aparição">aparição</span>
      </span>
    </li>
  </ol>
</template>

<style scoped>
.log {
  display: grid;
  gap: 0.25rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: grid;
  grid-template-columns: 2rem 1fr auto;
  gap: 0.5rem;
  align-items: center;
  padding: 0.3rem 0.6rem;
  border-radius: 8px;
  background: var(--paper);
  font-size: 0.9rem;
}

li.reveal-round {
  background: var(--warn-soft);
}

li.current {
  outline: 2px solid var(--accent);
}

.round {
  font-weight: 700;
  color: var(--ink-soft);
  font-variant-numeric: tabular-nums;
}

.played .ticket {
  font-weight: 700;
}

.ticket.black {
  color: var(--ink);
}

.station {
  font-weight: 700;
  color: var(--warn);
}

.seen,
.eye {
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
</style>
