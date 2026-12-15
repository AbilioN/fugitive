<script setup lang="ts">
import { computed } from 'vue'
import { botBadge, pieceLabel } from '../i18n/pt-BR'
import { useRoomStore } from '../stores/room'
import { pieceColor } from './pieces'

const store = useRoomStore()

const players = computed(() => {
  const room = store.room
  if (!room) return []
  const viewPieces = store.view?.pieces ?? []
  return room.players.map((player) => {
    const pieces = (room.assignment?.pieces ?? [])
      .filter((piece) => piece.controller === player.id)
      .map((piece) => {
        const index = viewPieces.findIndex((candidate) => candidate.id === piece.pieceId)
        return {
          id: piece.pieceId,
          label: pieceLabel(piece.pieceId),
          color: pieceColor(piece.kind, Math.max(index, 0)),
        }
      })
    const fugitive = room.assignment?.fugitive === player.id
    const presence = player.bot ? botBadge(player.bot) : player.connected ? 'online' : 'offline'
    return {
      ...player,
      fugitive,
      pieces,
      initial: player.nickname.trim().charAt(0).toLocaleUpperCase('pt-BR') || '?',
      presence,
      me: player.id === store.seat?.playerId,
    }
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
      <span
        class="avatar"
        :class="{ fugitive: player.fugitive }"
        :style="{
          background: player.fugitive ? undefined : (player.pieces[0]?.color ?? '#8a95a0'),
        }"
        aria-hidden="true"
        >{{ player.initial }}</span
      >
      <span class="name"> {{ player.nickname }}<small v-if="player.me"> (você)</small> </span>
      <span class="role">
        <span v-if="player.fugitive" class="piece fugitive-piece">Fugitivo</span>
        <template v-else-if="player.pieces.length > 0">
          <span
            v-for="piece in player.pieces"
            :key="piece.id"
            class="piece"
            :style="{ '--piece': piece.color }"
            >{{ piece.label }}</span
          >
        </template>
        <span v-else>—</span>
      </span>
      <span class="presence">{{ player.presence }}</span>
    </li>
  </ul>
  <p class="muted note">Se alguém cair, a vez espera a pessoa voltar pelo mesmo link.</p>
</template>

<style scoped>
.players {
  display: grid;
  gap: 0.4rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

li {
  display: grid;
  grid-template-columns: 2.2rem 1fr auto;
  gap: 0.15rem 0.6rem;
  align-items: center;
  padding: 0.5rem 0.65rem;
  border-radius: 12px;
  background: #fff;
  box-shadow: inset 0 0 0 1px var(--line);
}

.avatar {
  display: grid;
  grid-row: 1 / span 2;
  place-items: center;
  width: 2.2rem;
  height: 2.2rem;
  border-radius: 999px;
  color: #fff;
  font-weight: 800;
}

.avatar.fugitive {
  background: var(--gradient-warm);
}

.offline .avatar {
  opacity: 0.55;
}

.name {
  font-weight: 700;
}

.name small {
  font-weight: 500;
  color: var(--ink-soft);
}

.role {
  display: flex;
  flex-wrap: wrap;
  grid-column: 2;
  gap: 0.25rem;
  font-size: 0.8rem;
  color: var(--ink-soft);
}

.piece {
  --piece: var(--accent);

  padding: 0 0.45rem;
  border-radius: 999px;
  background: var(--piece);
  color: #fff;
  font-weight: 700;
}

.fugitive-piece {
  background: var(--warn);
}

.presence {
  grid-row: 1 / span 2;
  grid-column: 3;
  align-self: center;
  padding: 0.1rem 0.5rem;
  border-radius: 999px;
  background: #e3f3ec;
  font-size: 0.75rem;
  font-weight: 800;
  color: var(--ok);
}

.offline .presence {
  background: var(--warn-soft);
  color: var(--warn);
}

.bot .presence {
  background: var(--violet-soft);
  color: var(--violet);
}

.note {
  margin: 0.6rem 0 0;
  font-size: 0.8rem;
}
</style>
