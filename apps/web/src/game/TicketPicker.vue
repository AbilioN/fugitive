<script setup lang="ts">
import type { TicketType } from '@foragido/domain'
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { TICKET_LABELS } from '../i18n/pt-BR'
import { useRoomStore } from '../stores/room'
import AppIcon from '../ui/AppIcon.vue'
import { SECRET_COLOR, ticketIcon, transportIcon } from '../ui/icons'
import TransportBadge from '../ui/TransportBadge.vue'
import type { TicketOption } from './moves'

const store = useRoomStore()
const dialog = ref<HTMLElement | null>(null)
/** Quem abriu a janela (a estação ou o lance da lista): o foco volta para lá ao fechar. */
let opener: HTMLElement | null = null

const option = computed(() => store.selected)
const name = computed(() => {
  const id = option.value?.station
  return store.city?.map.stations.find((candidate) => candidate.id === id)?.label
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

/** O selo do bilhete: o do transporte que ele usa até a estação; o preto é a máscara. */
function badge(ticket: TicketOption) {
  const transport = ticket.transports[0]
  if (ticket.ticket === 'black' || !transport) {
    return { icon: ticketIcon(ticket.ticket), color: SECRET_COLOR }
  }
  return { icon: transportIcon(transport), color: transport.color }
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
    <p class="title">
      <span class="eyebrow">Ir para</span>
      <span class="where">
        <span class="station-disc">{{ option.station }}</span>
        <span class="visually-hidden">Estação {{ option.station }}</span>
        <span v-if="name">{{ name }}</span>
      </span>
    </p>
    <p v-if="leg" class="leg">{{ leg }}</p>
    <div class="options">
      <button
        v-for="ticket in option.tickets"
        :key="ticket.ticket"
        class="ticket"
        :class="{ secret: ticket.ticket === 'black' }"
        type="button"
        :data-ticket="ticket.ticket"
        :disabled="store.busy"
        @click="pick(ticket.ticket)"
      >
        <TransportBadge v-bind="badge(ticket)" />
        <span class="text">
          <span class="name">{{ TICKET_LABELS[ticket.ticket] }}</span>
          <small v-if="detail(ticket)">{{ detail(ticket) }}</small>
        </span>
        <span class="to" aria-hidden="true">
          <AppIcon name="arrow" />
          <span class="destination station-disc">{{ option.station }}</span>
        </span>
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
  gap: 0.7rem;
  width: min(25rem, calc(100% - 2rem));
  padding: 1rem;
  transform: translateX(-50%);
  border: 1px solid var(--line);
  border-top: 5px solid var(--accent);
  border-radius: calc(var(--radius) * 1.6);
  background: var(--card);
  box-shadow: 0 12px 40px rgb(30 42 51 / 28%);
  animation: rise 0.18s ease-out;
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translate(-50%, 0.75rem);
  }
}

.title {
  display: grid;
  gap: 0.2rem;
  margin: 0;
}

.eyebrow {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--accent);
}

.where {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 1.1rem;
  font-weight: 800;
}

.leg {
  margin: -0.4rem 0 0;
  font-size: 0.85rem;
  color: var(--accent);
  font-weight: 600;
}

.options {
  display: grid;
  gap: 0.45rem;
}

.ticket {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  min-height: 3.1rem;
  padding: 0.45rem 0.7rem;
  border: 2px solid var(--line);
  border-radius: 14px;
  background: var(--card);
  color: var(--ink);
  text-align: left;
  cursor: pointer;
  transition:
    border-color 0.15s,
    background 0.15s,
    transform 0.15s;
}

.ticket:hover:not(:disabled),
.ticket:focus-visible {
  border-color: var(--accent);
  background: var(--accent-soft);
  transform: translateY(-1px);
}

.ticket.secret:hover:not(:disabled),
.ticket.secret:focus-visible {
  border-color: var(--ink);
  background: var(--paper-strong);
}

.ticket:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.text {
  display: grid;
  flex: 1;
  min-width: 0;
}

.name {
  font-weight: 800;
}

.text small {
  font-weight: 500;
  color: var(--ink-soft);
}

.to {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  color: var(--ink-soft);
}

.cancel {
  justify-self: end;
}
</style>
