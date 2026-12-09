<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import EditorCanvas from './EditorCanvas.vue'
import EditorToolbar from './EditorToolbar.vue'
import MapPicker from './MapPicker.vue'
import StationInspector from './StationInspector.vue'
import ValidationPanel from './ValidationPanel.vue'
import { useEditorStore, type Tool } from './store'

const editor = useEditorStore()

const TOOL_KEYS: Readonly<Record<string, Tool>> = {
  v: 'select',
  e: 'station',
  c: 'connect',
  x: 'delete',
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

function onKeydown(event: KeyboardEvent): void {
  if (isTyping(event.target)) return
  const key = event.key.toLowerCase()
  const command = event.ctrlKey || event.metaKey
  if (command && (key === 'z' || key === 'y')) {
    event.preventDefault()
    if (key === 'y' || event.shiftKey) editor.redo()
    else editor.undo()
    return
  }
  if (command || event.altKey) return
  if (key === 'delete' || key === 'backspace') {
    editor.deleteSelected()
    return
  }
  if (key === 'escape') {
    editor.setTool(editor.tool)
    editor.highlight([])
    return
  }
  const tool = TOOL_KEYS[key]
  if (tool) {
    editor.setTool(tool)
    return
  }
  const transport = /^[1-9]$/.test(key) ? editor.map?.transports[Number(key) - 1] : undefined
  if (transport) editor.setTransport(transport.id)
}

onMounted(() => {
  if (!editor.map) editor.restore()
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="editor" data-testid="map-editor">
    <EditorToolbar />
    <div class="workspace">
      <EditorCanvas v-if="editor.map" />
      <div v-else class="empty">
        <p>Abra um mapa do repositório, importe um <code>map.json</code> ou crie um mapa novo.</p>
      </div>
      <aside class="side">
        <MapPicker />
        <StationInspector v-if="editor.selectedStation" />
        <ValidationPanel v-if="editor.report" />
      </aside>
    </div>
  </div>
</template>

<style scoped>
.editor {
  position: fixed;
  inset: 0;
  display: grid;
  grid-template-rows: auto 1fr;
  font-family: system-ui, sans-serif;
  font-size: 14px;
  color: #23272b;
  background: #eef0f2;
}

.workspace {
  display: flex;
  min-height: 0;
}

.empty {
  flex: 1;
  display: grid;
  place-items: center;
  color: #5b636b;
}

.side {
  flex: 0 0 22rem;
  overflow-y: auto;
  border-left: 1px solid #d5d9dd;
  background: #fafbfc;
}

.side :deep(.panel) {
  padding: 0.75rem 1rem;
  border-bottom: 1px solid #e3e6e9;
}

.side :deep(h2) {
  margin: 0 0 0.5rem;
  font-size: 0.95rem;
}

.side :deep(label) {
  display: block;
  margin: 0.35rem 0;
}

.side :deep(input:not([type='checkbox'])),
.side :deep(select) {
  box-sizing: border-box;
  width: 100%;
  margin-top: 0.15rem;
}

.side :deep([role='alert']) {
  color: #a12650;
}
</style>
