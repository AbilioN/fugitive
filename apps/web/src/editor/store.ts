import { MapFileSchema, validateMap, type MapFile } from '@foragido/map-tools'
import { defineStore } from 'pinia'
import { computed, ref, shallowRef, watch } from 'vue'
import {
  addStation,
  deleteStation,
  exportMap,
  moveStation,
  newMap,
  renumberStation,
  setLabel as labelStation,
  toggleConnection,
  toggleStart as toggleStartStation,
  type NewMapOptions,
  type Point,
  type RenumberResult,
} from './document'
import {
  canRedo,
  canUndo,
  createHistory,
  record,
  redo as redoStep,
  undo as undoStep,
  type History,
} from './history'
import { REPO_MAPS } from './repo-maps'

export type Tool = 'select' | 'station' | 'connect' | 'delete'

/** De onde veio a imagem de fundo: só a do repositório sobrevive a recarregar a página. */
type BackgroundSource =
  { readonly kind: 'repo'; readonly mapId: string } | { readonly kind: 'none' }

const STORAGE_KEY = 'foragido:editor:v1'

export const useEditorStore = defineStore('map-editor', () => {
  const history = shallowRef<History<MapFile> | null>(null)
  /** Mapa provisório durante um arraste: vira um passo só no histórico ao soltar. */
  const draft = shallowRef<MapFile | null>(null)
  const backgroundUrl = ref<string | null>(null)
  const backgroundSource = shallowRef<BackgroundSource>({ kind: 'none' })
  const tool = ref<Tool>('select')
  const transport = ref('taxi')
  const selected = ref<number | null>(null)
  /** Primeira estação de uma conexão em andamento. */
  const pending = ref<number | null>(null)
  const highlighted = ref<readonly number[]>([])

  const map = computed(() => draft.value ?? history.value?.present ?? null)
  const report = computed(() => (map.value ? validateMap(map.value) : null))
  const selectedStation = computed(
    () => map.value?.stations.find((station) => station.id === selected.value) ?? null,
  )
  const undoable = computed(() => history.value !== null && canUndo(history.value))
  const redoable = computed(() => history.value !== null && canRedo(history.value))

  function open(next: MapFile, background: string | null, source: BackgroundSource): void {
    history.value = createHistory(next)
    draft.value = null
    backgroundUrl.value = background
    backgroundSource.value = source
    transport.value = next.transports[0]?.id ?? 'taxi'
    selected.value = null
    pending.value = null
    highlighted.value = []
  }

  function apply(change: (current: MapFile) => MapFile): void {
    if (!history.value) return
    history.value = record(history.value, change(history.value.present))
  }

  function openRepoMap(id: string): void {
    const repo = REPO_MAPS.find((candidate) => candidate.id === id)
    if (repo) open(repo.map, repo.backgroundUrl ?? null, { kind: 'repo', mapId: repo.id })
  }

  function createMap(options: NewMapOptions): void {
    open(newMap(options), null, { kind: 'none' })
  }

  /** Abre um map.json colado ou escolhido. Devolve a mensagem de erro, ou null se abriu. */
  function importJson(text: string): string | null {
    let json: unknown
    try {
      json = JSON.parse(text)
    } catch {
      return 'O arquivo não é um JSON válido.'
    }
    const parsed = MapFileSchema.safeParse(json)
    if (!parsed.success) {
      const [first] = validateMap(json).errors
      return `O arquivo não segue o formato do map.json: ${first?.message ?? 'erro desconhecido'}`
    }
    const repo = REPO_MAPS.find((candidate) => candidate.id === parsed.data.id)
    if (repo?.backgroundUrl) open(parsed.data, repo.backgroundUrl, { kind: 'repo', mapId: repo.id })
    else open(parsed.data, null, { kind: 'none' })
    return null
  }

  /** Usa uma imagem escolhida pelo usuário (URL local, vale só nesta sessão). */
  function setBackgroundImage(url: string): void {
    backgroundUrl.value = url
    backgroundSource.value = { kind: 'none' }
  }

  function setTool(next: Tool): void {
    tool.value = next
    pending.value = null
  }

  function setTransport(id: string): void {
    transport.value = id
  }

  function clickMap(point: Point): void {
    if (tool.value === 'station' && history.value) {
      const added = addStation(history.value.present, point)
      history.value = record(history.value, added.map)
      selected.value = added.id
      return
    }
    selected.value = null
    pending.value = null
  }

  function clickStation(id: number): void {
    switch (tool.value) {
      case 'connect':
        if (pending.value === null) {
          pending.value = id
        } else if (pending.value === id) {
          pending.value = null
        } else {
          const from = pending.value
          apply((current) => toggleConnection(current, from, id, transport.value))
          pending.value = id
        }
        selected.value = pending.value
        return
      case 'delete':
        apply((current) => deleteStation(current, id))
        if (selected.value === id) selected.value = null
        return
      case 'select':
      case 'station':
        selected.value = id
    }
  }

  function startDrag(id: number): void {
    selected.value = id
    draft.value = history.value?.present ?? null
  }

  function dragTo(point: Point): void {
    if (draft.value && selected.value !== null) {
      draft.value = moveStation(draft.value, selected.value, point)
    }
  }

  function endDrag(): void {
    if (history.value && draft.value) history.value = record(history.value, draft.value)
    draft.value = null
  }

  function withSelected(change: (current: MapFile, id: number) => MapFile): void {
    const id = selected.value
    if (id !== null) apply((current) => change(current, id))
  }

  function setLabel(label: string): void {
    withSelected((current, id) => labelStation(current, id, label))
  }

  function toggleStart(): void {
    withSelected(toggleStartStation)
  }

  function deleteSelected(): void {
    withSelected(deleteStation)
    selected.value = null
  }

  /** Troca o número da estação selecionada. Devolve o motivo da recusa, ou null se trocou. */
  function renumber(to: number): Exclude<RenumberResult, { ok: true }>['reason'] | null {
    const current = history.value?.present
    if (!current || selected.value === null) return 'unknown-station'
    const result = renumberStation(current, selected.value, to)
    if (!result.ok) return result.reason
    apply(() => result.map)
    selected.value = to
    return null
  }

  function removeConnection(a: number, b: number, transportId: string): void {
    apply((current) => toggleConnection(current, a, b, transportId))
  }

  function undo(): void {
    if (history.value) history.value = undoStep(history.value)
  }

  function redo(): void {
    if (history.value) history.value = redoStep(history.value)
  }

  function highlight(stations: readonly number[]): void {
    highlighted.value = stations
  }

  function exportJson(): string {
    return map.value ? exportMap(map.value) : ''
  }

  /** Recupera o trabalho salvo no navegador. Devolve se havia algo para recuperar. */
  function restore(): boolean {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) return false
    try {
      const { map: json, background } = JSON.parse(saved) as {
        map: unknown
        background?: BackgroundSource
      }
      const parsed = MapFileSchema.safeParse(json)
      if (!parsed.success) return false
      const repo =
        background?.kind === 'repo'
          ? REPO_MAPS.find((candidate) => candidate.id === background.mapId)
          : undefined
      open(
        parsed.data,
        repo?.backgroundUrl ?? null,
        repo ? { kind: 'repo', mapId: repo.id } : { kind: 'none' },
      )
      return true
    } catch {
      return false
    }
  }

  watch(history, (current) => {
    if (!current) return
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ map: current.present, background: backgroundSource.value }),
    )
  })

  return {
    map,
    report,
    backgroundUrl,
    tool,
    transport,
    selected,
    selectedStation,
    pending,
    highlighted,
    canUndo: undoable,
    canRedo: redoable,
    openRepoMap,
    createMap,
    importJson,
    setBackgroundImage,
    setTool,
    setTransport,
    clickMap,
    clickStation,
    startDrag,
    dragTo,
    endDrag,
    setLabel,
    toggleStart,
    deleteSelected,
    renumber,
    removeConnection,
    undo,
    redo,
    highlight,
    exportJson,
    restore,
  }
})
