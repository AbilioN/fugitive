<script setup lang="ts">
import { computed } from 'vue'
import { TICKET_LABELS } from '../i18n/pt-BR'
import { useRoomStore } from '../stores/room'
import AppIcon from '../ui/AppIcon.vue'
import { ticketColor, ticketIcon } from '../ui/icons'
import TransportBadge from '../ui/TransportBadge.vue'

const store = useRoomStore()

/**
 * Uma linha por rodada: o ícone do bilhete usado e, quando se sabe a estação (uma aparição, ou o
 * próprio trajeto do fugitivo), uma seta para ela. O lance escondido mostra só o ícone.
 */
const rows = computed(() => {
  const view = store.view
  if (!view) return []
  const transports = store.city?.map.transports ?? []
  const entries = new Map(view.log.map((entry) => [entry.round, entry]))
  const path = new Map((view.fugitive.path ?? []).map((step) => [step.round, step.station]))
  return Array.from({ length: view.maxRounds }, (_, index) => {
    const round = index + 1
    const entry = entries.get(round)
    return {
      round,
      reveal: view.revealRounds.includes(round),
      ticket: entry
        ? {
            label: TICKET_LABELS[entry.ticket],
            icon: ticketIcon(entry.ticket, transports),
            color: ticketColor(entry.ticket, transports),
          }
        : null,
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
      <span class="move">
        <template v-if="row.ticket">
          <TransportBadge
            :icon="row.ticket.icon"
            :color="row.ticket.color"
            :label="row.ticket.label"
          />
          <template v-if="row.station !== null">
            <AppIcon name="arrow" class="arrow" />
            <span class="destination station-disc">{{ row.station }}</span>
          </template>
        </template>
        <span v-else class="empty">—</span>
      </span>
      <span class="tag">
        <span v-if="row.revealedAt !== null" class="seen">visto</span>
        <span v-else-if="row.reveal && !row.ticket" class="eye">aparição</span>
      </span>
    </li>
  </ol>
</template>

<style scoped>
.log {
  display: grid;
  gap: 0.3rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: grid;
  grid-template-columns: 1.9rem 1fr auto;
  gap: 0.5rem;
  align-items: center;
  min-height: 2.5rem;
  padding: 0.25rem 0.6rem;
  border-radius: 12px;
  background: var(--paper);
  font-size: 0.9rem;
}

li.played {
  background: #fff;
  box-shadow: inset 0 0 0 1px var(--line);
}

li.reveal-round {
  background: var(--warn-soft);
  box-shadow: inset 0 0 0 1px #f2c9b3;
}

li.current {
  box-shadow: inset 0 0 0 2px var(--accent);
}

.round {
  display: grid;
  place-items: center;
  width: 1.6rem;
  height: 1.6rem;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 800;
  color: var(--ink-soft);
  font-variant-numeric: tabular-nums;
}

.current .round {
  background: var(--accent);
  color: var(--accent-ink);
}

.move {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.arrow {
  color: var(--ink-soft);
}

.empty {
  color: var(--ink-soft);
}

.seen,
.eye {
  padding: 0.1rem 0.5rem;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.seen {
  background: var(--warn);
  color: #fff;
}

.eye {
  color: var(--warn);
}
</style>
