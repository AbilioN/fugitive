<script setup lang="ts">
import { ref } from 'vue'
import { useEditorStore, type Tool } from './store'

const editor = useEditorStore()

const TOOLS: readonly { id: Tool; label: string; key: string }[] = [
  { id: 'select', label: 'Selecionar', key: 'V' },
  { id: 'station', label: 'Estação', key: 'E' },
  { id: 'connect', label: 'Conexão', key: 'C' },
  { id: 'delete', label: 'Apagar', key: 'X' },
]

const message = ref('')

function download(): void {
  const map = editor.map
  if (!map) return
  const url = URL.createObjectURL(new Blob([editor.exportJson()], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'map.json'
  link.click()
  URL.revokeObjectURL(url)
  message.value = `Salve o arquivo em maps/${map.id}/map.json.`
}

async function copy(): Promise<void> {
  try {
    await navigator.clipboard.writeText(editor.exportJson())
    message.value = 'JSON copiado.'
  } catch {
    message.value = 'O navegador não deixou copiar; use "Baixar map.json".'
  }
}
</script>

<template>
  <header class="toolbar">
    <strong class="title">Editor de mapas</strong>
    <div class="group" role="group" aria-label="Ferramentas">
      <button
        v-for="tool in TOOLS"
        :key="tool.id"
        type="button"
        :data-testid="`tool-${tool.id}`"
        :aria-pressed="editor.tool === tool.id"
        :title="`${tool.label} (${tool.key})`"
        @click="editor.setTool(tool.id)"
      >
        {{ tool.label }} <kbd>{{ tool.key }}</kbd>
      </button>
    </div>
    <div v-if="editor.map" class="group" role="group" aria-label="Transporte das novas conexões">
      <button
        v-for="(transport, index) in editor.map.transports"
        :key="transport.id"
        type="button"
        :data-testid="`transport-${transport.id}`"
        :aria-pressed="editor.transport === transport.id"
        :title="`${transport.label}: bilhete ${transport.ticket} (${index + 1})`"
        @click="editor.setTransport(transport.id)"
      >
        <span class="swatch" :style="{ background: transport.color }" />
        {{ transport.label }} <kbd>{{ index + 1 }}</kbd>
      </button>
    </div>
    <div class="group">
      <button type="button" :disabled="!editor.canUndo" title="Ctrl+Z" @click="editor.undo()">
        Desfazer
      </button>
      <button type="button" :disabled="!editor.canRedo" title="Ctrl+Shift+Z" @click="editor.redo()">
        Refazer
      </button>
    </div>
    <div class="group">
      <button type="button" data-testid="download-json" :disabled="!editor.map" @click="download">
        Baixar map.json
      </button>
      <button type="button" data-testid="copy-json" :disabled="!editor.map" @click="copy">
        Copiar JSON
      </button>
      <span class="message" role="status">{{ message }}</span>
    </div>
  </header>
</template>

<style scoped>
.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 1rem;
  padding: 0.5rem 1rem;
  border-bottom: 1px solid #d5d9dd;
  background: #fff;
}

.group {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

button {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.3rem 0.6rem;
  border: 1px solid #c6ccd2;
  border-radius: 6px;
  background: #fff;
  font: inherit;
  cursor: pointer;
}

button[aria-pressed='true'] {
  border-color: #1d5fa8;
  background: #e5eef9;
}

button:disabled {
  opacity: 0.5;
  cursor: default;
}

kbd {
  font-size: 0.75em;
  color: #6b737b;
}

.swatch {
  width: 0.8rem;
  height: 0.8rem;
  border-radius: 50%;
}

.message {
  color: #4f575f;
}
</style>
