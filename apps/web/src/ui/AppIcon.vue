<script setup lang="ts">
import { ICONS, type IconName } from './icons'

// Um ícone do jogo, decorativo: quem precisa de nome é o botão ou o texto ao lado.
defineProps<{ name: IconName }>()
</script>

<template>
  <svg
    class="icon"
    :data-icon="name"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path v-for="(d, index) in ICONS[name]" :key="index" :d="d" />
  </svg>
</template>

<style scoped>
.icon {
  flex: none;
  width: 1.15em;
  height: 1.15em;
}
</style>
