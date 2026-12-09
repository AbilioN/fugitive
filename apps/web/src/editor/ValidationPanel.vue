<script setup lang="ts">
import { computed } from 'vue'
import { useEditorStore } from './store'

const editor = useEditorStore()
const report = computed(() => editor.report)

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`
</script>

<template>
  <section v-if="report" class="panel" data-testid="validation-panel">
    <h2>Validação</h2>
    <p :class="report.valid ? 'ok' : 'bad'">
      <template v-if="report.valid">Nenhum erro: o mapa pode ser salvo.</template>
      <template v-else>{{ plural(report.errors.length, 'erro', 'erros') }} a corrigir.</template>
      {{ plural(report.warnings.length, 'aviso', 'avisos') }}.
    </p>
    <ul>
      <li v-for="(issue, index) in report.errors" :key="`e${index}`">
        <button
          type="button"
          class="issue error"
          :data-testid="`issue-${issue.code}`"
          @click="editor.highlight(issue.stations)"
        >
          {{ issue.message }}
        </button>
      </li>
      <li v-for="(issue, index) in report.warnings" :key="`w${index}`">
        <button
          type="button"
          class="issue warning"
          :data-testid="`issue-${issue.code}`"
          @click="editor.highlight(issue.stations)"
        >
          {{ issue.message }}
        </button>
      </li>
    </ul>
    <p v-if="report.metrics" class="metrics">
      {{ report.metrics.stations }} estações, {{ report.metrics.connections }} conexões, graus de
      {{ report.metrics.degree.min }} a {{ report.metrics.degree.max }}, metrô em
      {{ Math.round(report.metrics.metroCoverage * 100) }}% das estações,
      {{ report.metrics.startStations }} estações de início.
    </p>
  </section>
</template>

<style scoped>
.ok {
  color: #1f6b4a;
}

.bad {
  color: #a12650;
}

ul {
  margin: 0;
  padding: 0;
  list-style: none;
}

.issue {
  width: 100%;
  margin: 0.15rem 0;
  padding: 0.35rem 0.5rem;
  border: 0;
  border-left: 4px solid;
  border-radius: 4px;
  background: #fff;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.error {
  border-color: #c2185b;
}

.warning {
  border-color: #b27b16;
}

.metrics {
  color: #5b636b;
}
</style>
