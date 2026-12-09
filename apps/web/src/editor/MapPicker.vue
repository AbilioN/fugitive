<script setup lang="ts">
import { reactive, ref } from 'vue'
import { REPO_MAPS } from './repo-maps'
import { useEditorStore } from './store'

const editor = useEditorStore()

const cities = REPO_MAPS.filter((repo) => !repo.fixture)
const fixtures = REPO_MAPS.filter((repo) => repo.fixture)
const chosen = ref(REPO_MAPS[0]?.id ?? '')
const problem = ref('')
const form = reactive({ id: '', name: '', width: 4000, height: 3000, background: 'background.svg' })

const fileOf = (event: Event) => (event.target as HTMLInputElement).files?.[0]

function openChosen(): void {
  editor.openRepoMap(chosen.value)
  problem.value = ''
}

async function importJson(event: Event): Promise<void> {
  const file = fileOf(event)
  if (file) problem.value = editor.importJson(await file.text()) ?? ''
}

function chooseBackground(event: Event): void {
  const file = fileOf(event)
  if (file) editor.setBackgroundImage(URL.createObjectURL(file))
}

function create(): void {
  editor.createMap({ ...form })
  problem.value = ''
}
</script>

<template>
  <section class="panel">
    <h2>Abrir um mapa</h2>
    <div class="row">
      <select v-model="chosen" data-testid="repo-map-select" aria-label="Mapas do repositório">
        <optgroup label="Cidades">
          <option v-for="repo in cities" :key="repo.id" :value="repo.id">{{ repo.name }}</option>
        </optgroup>
        <optgroup label="Mapas de teste">
          <option v-for="repo in fixtures" :key="repo.id" :value="repo.id">{{ repo.name }}</option>
        </optgroup>
      </select>
      <button type="button" data-testid="open-repo-map" @click="openChosen">Abrir</button>
    </div>
    <label>
      Importar map.json
      <input
        type="file"
        accept=".json,application/json"
        data-testid="import-json"
        @change="importJson"
      />
    </label>
    <label v-if="editor.map">
      Imagem de fundo
      <input
        type="file"
        accept="image/*"
        data-testid="import-background"
        @change="chooseBackground"
      />
    </label>
    <p v-if="problem" role="alert">{{ problem }}</p>
    <details :open="!editor.map">
      <summary>Novo mapa</summary>
      <form data-testid="new-map-form" @submit.prevent="create">
        <label>
          Id (nome da pasta)
          <input
            v-model="form.id"
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            placeholder="sao-paulo"
            data-testid="new-map-id"
          />
        </label>
        <label>
          Nome
          <input v-model="form.name" required placeholder="São Paulo" data-testid="new-map-name" />
        </label>
        <label>
          Largura da imagem (px)
          <input v-model.number="form.width" type="number" min="1" data-testid="new-map-width" />
        </label>
        <label>
          Altura da imagem (px)
          <input v-model.number="form.height" type="number" min="1" data-testid="new-map-height" />
        </label>
        <label>
          Arquivo da imagem
          <input v-model="form.background" required data-testid="new-map-background" />
        </label>
        <button type="submit">Criar mapa</button>
      </form>
    </details>
  </section>
</template>

<style scoped>
.row {
  display: flex;
  gap: 0.4rem;
}

select {
  flex: 1;
}

summary {
  margin-top: 0.5rem;
  cursor: pointer;
}
</style>
