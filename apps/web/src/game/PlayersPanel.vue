<script setup lang="ts">
import { computed } from 'vue'
import { botBadge, pieceLabel } from '../i18n/pt-BR'
import { useRoomStore } from '../stores/room'

const store = useRoomStore()

const players = computed(() => {
  const room = store.room
  if (!room) return []
  return room.players.map((player) => {
    const pieces = (room.assignment?.pieces ?? [])
      .filter((piece) => piece.controller === player.id)
      .map((piece) => pieceLabel(piece.pieceId))
    const role = room.assignment?.fugitive === player.id ? 'Fugitivo' : pieces.join(', ') || '—'
    const presence = player.bot ? botBadge(player.bot) : player.connected ? 'online' : 'offline'
    return { ...player, role, presence, me: player.id === store.seat?.playerId }
  })
})
</script>

<template>
  <ul data-testid="game-players" class="players">
    <li
      v-for="player in players"
      :key="player.id"
      :class="{ offline: !player.connected && !player.bot, bot: player.bot }"
    >
      <span class="name"> {{ player.nickname }}<small v-if="player.me"> (você)</small> </span>
      <span class="role">{{ player.role }}</span>
      <span class="presence">{{ player.presence }}</span>
    </li>
  </ul>
  <p class="muted note">Se alguém cair, a vez espera a pessoa voltar pelo mesmo link.</p>
</template>

<style scoped>
.players {
  display: grid;
  gap: 0.35rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 0.1rem 0.5rem;
  padding: 0.45rem 0.65rem;
  border-radius: var(--radius);
  background: var(--paper);
}

.name {
  font-weight: 700;
}

.name small {
  font-weight: 500;
  color: var(--ink-soft);
}

.role {
  grid-column: 1;
  font-size: 0.85rem;
  color: var(--ink-soft);
}

.presence {
  grid-row: 1 / span 2;
  grid-column: 2;
  align-self: center;
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--ok);
}

.offline .presence {
  color: var(--warn);
}

.bot .presence {
  color: var(--accent);
}

.note {
  margin: 0.6rem 0 0;
  font-size: 0.8rem;
}
</style>
