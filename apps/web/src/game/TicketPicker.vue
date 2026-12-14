<script setup lang="ts">
import type { TicketType } from '@foragido/domain'
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { TICKET_LABELS } from '../i18n/pt-BR'
import { useRoomStore } from '../stores/room'
import type { TicketOption } from './moves'

const store = useRoomStore()
const dialog = ref<HTMLElement | null>(null)
/** Quem abriu a janela (a estação ou o lance da lista): o foco volta para lá ao fechar. */
let opener: HTMLElement | null = null

const option = computed(() => store.selected)
const label = computed(() => {
  const id = option.value?.station
  const station = store.city?.map.stations.find((candidate) => candidate.id === id)
  return station?.label ? `Estação ${id} · ${station.label}` : `Estação ${id ?? ''}`
})
const leg = computed(() => {
  if (!store.doubleMove) return null
  return store.midway ? '2º lance do movimento duplo' : '1º lance do movimento duplo'
})

function detail(ticket: TicketOption): string {
  if (ticket.ticket === 'black') return 'esconde o transporte usado'
  const names = ticket.transports.map((transport) => transport.label)
  return names.filter((name) => name !== TICKET_LABELS[ticket.ticket]).join(', ')
}

function swatch(ticket: TicketOption): string {
  return ticket.ticket === 'black' ? 'var(--ink)' : (ticket.transports[0]?.color ?? 'var(--line)')
}

function pick(ticket: TicketType): void {
  void store.chooseTicket(ticket)
}

/** O Tab circula dentro da janela: do último botão volta ao primeiro, e vice-versa. */
function trapTab(event: KeyboardEvent): void {
  const buttons = [...(dialog.value?.querySelectorAll<HTMLButtonElement>('button') ?? [])].filter(
    (button) => !button.disabled,
  )
  const first = buttons[0]
  const last = buttons.at(-1)
  if (!first || !last) return
  const active = document.activeElement
  if (event.shiftKey && (active === first || !dialog.value?.contains(active))) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && (active === last || !dialog.value?.contains(active))) {
    event.preventDefault()
    first.focus()
  }
}

function onKey(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.stopPropagation()
    store.cancel()
  } else if (event.key === 'Tab') {
    trapTab(event)
  }
}

onMounted(async () => {
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
  await nextTick()
  dialog.value?.querySelector<HTMLButtonElement>('[data-ticket]')?.focus()
})

onBeforeUnmount(() => {
  // Se o foco ainda está na janela (ou se perdeu), ele volta para quem a abriu.
  const active = document.activeElement
  const lost = active === null || active === document.body || dialog.value?.contains(active)
  if (lost && opener?.isConnected) void nextTick(() => opener?.focus())
})
</script>

<template>
  <div
    v-if="option"
    ref="dialog"
    class="picker"
    role="dialog"
    aria-modal="true"
    aria-label="Escolha o bilhete"
    @keydown="onKey"
    @pointerdown.stop
  >
    <p class="title">{{ label }}</p>
    <p v-if="leg" class="leg">{{ leg }}</p>
    <div class="options">
      <button
        v-for="ticket in option.tickets"
        :key="ticket.ticket"
        class="button ticket"
        type="button"
        :data-ticket="ticket.ticket"
        :disabled="store.busy"
        @click="pick(ticket.ticket)"
      >
        <span class="swatch" :style="{ background: swatch(ticket) }" aria-hidden="true"></span>
        <span class="name">{{ TICKET_LABELS[ticket.ticket] }}</span>
        <small v-if="detail(ticket)">{{ detail(ticket) }}</small>
      </button>
    </div>
    <button class="button cancel" type="button" @click="store.cancel()">Cancelar</button>
  </div>
</template>

<style scoped>
.picker {
  position: absolute;
  bottom: 1rem;
  left: 50%;
  z-index: 10;
  display: grid;
  gap: 0.6rem;
  width: min(24rem, calc(100% - 2rem));
  padding: 1rem;
  transform: translateX(-50%);
  border: 1px solid var(--line);
  border-radius: calc(var(--radius) * 1.4);
  background: var(--card);
  box-shadow: var(--shadow);
}

.title {
  margin: 0;
  font-weight: 700;
}

.leg {
  margin: -0.4rem 0 0;
  font-size: 0.85rem;
  color: var(--accent);
  font-weight: 600;
}

.options {
  display: grid;
  gap: 0.4rem;
}

.ticket {
  justify-content: flex-start;
  min-height: 2.8rem;
}

.swatch {
  width: 1rem;
  height: 1rem;
  border-radius: 4px;
}

.ticket small {
  margin-left: auto;
  font-weight: 500;
  color: var(--ink-soft);
}

.cancel {
  justify-self: end;
}
</style>
