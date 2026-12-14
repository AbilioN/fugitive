<script setup lang="ts">
import GameBoard from '../board/GameBoard.vue'
import { useRoomStore } from '../stores/room'

const store = useRoomStore()
</script>

<template>
  <section data-testid="game-screen" class="game-screen">
    <GameBoard v-if="store.city" />
  </section>
</template>

<style scoped>
.game-screen {
  display: grid;
  height: 100dvh;
}
</style>
