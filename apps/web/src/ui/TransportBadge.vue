<script setup lang="ts">
import AppIcon from './AppIcon.vue'
import type { IconName } from './icons'

// O selo de um transporte ou bilhete: o ícone em branco sobre a cor dele. O `label`, quando vem,
// é o nome lido pelo leitor de tela e mostrado ao passar o mouse.
defineProps<{ icon: IconName; color: string; label?: string }>()
</script>

<template>
  <span class="badge" :style="{ '--badge': color }" :title="label">
    <AppIcon :name="icon" />
    <span v-if="label" class="visually-hidden">{{ label }}</span>
  </span>
</template>

<style scoped>
.badge {
  position: relative;
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 1.85rem;
  height: 1.85rem;
  border-radius: 999px;
  background: var(--badge);
  box-shadow:
    inset 0 -2px 0 rgb(0 0 0 / 16%),
    0 1px 2px rgb(30 42 51 / 18%);
  color: #fff;
  font-size: 0.95rem;
}

.badge :deep(.icon) {
  stroke-width: 2.3;
}
</style>
