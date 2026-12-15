import { validateMap } from '@foragido/map-tools'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { REPO_MAPS } from './repo-maps'
import { useEditorStore } from './store'

beforeEach(() => {
  localStorage.clear()
  setActivePinia(createPinia())
})

function editorWithBlankMap() {
  const editor = useEditorStore()
  editor.createMap({ id: 'nova', name: 'Nova', width: 1000, height: 800, background: 'fundo.svg' })
  return editor
}

/** Cria estações clicando no mapa com a ferramenta de estação. */
function placeStations(editor: ReturnType<typeof useEditorStore>, points: [number, number][]) {
  editor.setTool('station')
  for (const [x, y] of points) editor.clickMap({ x, y })
}

describe('Editor de mapas: mapas do repositório', () => {
  it('lista as cidades e os mapas de teste da pasta maps/', () => {
    expect(REPO_MAPS.map((repo) => [repo.id, repo.fixture])).toEqual(
      expect.arrayContaining([
        ['rio-de-janeiro', false],
        ['tiny-city', true],
      ]),
    )
  })

  it('abre um mapa do repositório com a imagem de fundo', () => {
    const editor = useEditorStore()

    editor.openRepoMap('rio-de-janeiro')

    expect(editor.map?.id).toBe('rio-de-janeiro')
    expect(editor.backgroundUrl).toContain('background.webp')
    expect(editor.transport).toBe('taxi')
  })
})

describe('Editor de mapas: ferramentas', () => {
  it('com a ferramenta de estação, clicar no mapa cria e seleciona uma estação', () => {
    const editor = editorWithBlankMap()

    placeStations(editor, [[100, 120]])

    expect(editor.map?.stations).toEqual([{ id: 1, x: 100, y: 120 }])
    expect(editor.selected).toBe(1)
  })

  it('com a ferramenta de conexão, liga as estações clicadas em sequência com o transporte escolhido', () => {
    const editor = editorWithBlankMap()
    placeStations(editor, [
      [100, 100],
      [200, 100],
      [300, 100],
    ])
    editor.setTool('connect')
    editor.setTransport('bus')

    for (const id of [1, 2, 3]) editor.clickStation(id)

    expect(editor.map?.connections).toEqual([
      { a: 1, b: 2, transport: 'bus' },
      { a: 2, b: 3, transport: 'bus' },
    ])
    expect(editor.pending).toBe(3)
  })

  it('clicar de novo na estação pendente, ou trocar de ferramenta, encerra a conexão', () => {
    const editor = editorWithBlankMap()
    placeStations(editor, [[100, 100]])
    editor.setTool('connect')

    editor.clickStation(1)
    editor.clickStation(1)
    expect(editor.pending).toBeNull()

    editor.clickStation(1)
    editor.setTool('select')
    expect(editor.pending).toBeNull()
  })

  it('com a ferramenta de apagar, clicar numa estação a remove com as conexões', () => {
    const editor = editorWithBlankMap()
    placeStations(editor, [
      [100, 100],
      [200, 100],
    ])
    editor.setTool('connect')
    editor.clickStation(1)
    editor.clickStation(2)
    editor.setTool('delete')

    editor.clickStation(2)

    expect(editor.map?.stations.map((station) => station.id)).toEqual([1])
    expect(editor.map?.connections).toEqual([])
    expect(editor.selected).toBeNull()
  })

  it('arrastar uma estação vira um único passo no desfazer', () => {
    const editor = editorWithBlankMap()
    placeStations(editor, [[100, 100]])

    editor.startDrag(1)
    editor.dragTo({ x: 150, y: 150 })
    editor.dragTo({ x: 300, y: 310 })
    editor.endDrag()

    expect(editor.map?.stations).toEqual([{ id: 1, x: 300, y: 310 }])
    editor.undo()
    expect(editor.map?.stations).toEqual([{ id: 1, x: 100, y: 100 }])
    editor.redo()
    expect(editor.map?.stations).toEqual([{ id: 1, x: 300, y: 310 }])
  })

  it('edita nome, número e início da estação selecionada', () => {
    const editor = editorWithBlankMap()
    placeStations(editor, [
      [100, 100],
      [200, 100],
    ])
    editor.clickStation(1)

    editor.setLabel('Farol')
    editor.toggleStart()
    expect(editor.renumber(2)).toBe('id-taken')
    expect(editor.renumber(10)).toBeNull()

    expect(editor.selected).toBe(10)
    expect(editor.selectedStation).toEqual({ id: 10, x: 100, y: 100, label: 'Farol' })
    expect(editor.map?.startStations).toEqual([10])
  })
})

describe('Editor de mapas: validação ao vivo', () => {
  it('o relatório acompanha cada alteração', () => {
    const editor = editorWithBlankMap()
    placeStations(editor, [[100, 100]])
    const before = editor.report?.errors.map((issue) => issue.code)

    placeStations(editor, [[2000, 100]])

    expect(before).not.toContain('out-of-bounds')
    expect(editor.report?.errors.map((issue) => issue.code)).toContain('out-of-bounds')
  })

  it('escolher um problema destaca as estações envolvidas', () => {
    const editor = editorWithBlankMap()

    editor.highlight([3, 4])

    expect(editor.highlighted).toEqual([3, 4])
  })
})

describe('Editor de mapas: importar, exportar e salvar', () => {
  it('importa um map.json', () => {
    const editor = useEditorStore()
    const rio = REPO_MAPS.find((repo) => repo.id === 'rio-de-janeiro')

    expect(editor.importJson(JSON.stringify(rio?.map))).toBeNull()
    expect(editor.map?.stations).toHaveLength(72)
  })

  it('recusa um arquivo que não é JSON ou não segue o formato, explicando o motivo', () => {
    const editor = useEditorStore()

    expect(editor.importJson('{ nada')).toMatch(/JSON/)
    expect(editor.importJson('{"id": "x"}')).toMatch(/name/)
    expect(editor.map).toBeNull()
  })

  it('salva o trabalho no navegador e recupera ao reabrir o editor', async () => {
    const editor = editorWithBlankMap()
    placeStations(editor, [[100, 100]])
    await Promise.resolve()

    setActivePinia(createPinia())
    const reopened = useEditorStore()

    expect(reopened.restore()).toBe(true)
    expect(reopened.map?.stations).toEqual([{ id: 1, x: 100, y: 100 }])
  })

  it('pronto da fase: um mapa montado só com ações do editor passa no validador', () => {
    const editor = editorWithBlankMap()
    const columns = 5
    const rows = 4
    const points: [number, number][] = []
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++)
        points.push([100 + column * 200, 100 + row * 200])
    }
    placeStations(editor, points)
    const id = (row: number, column: number) => row * columns + column + 1

    editor.setTool('connect')
    editor.setTransport('taxi')
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) editor.clickStation(id(row, column))
      editor.setTool('connect')
    }
    for (let column = 0; column < columns; column++) {
      for (let row = 0; row < rows; row++) editor.clickStation(id(row, column))
      editor.setTool('connect')
    }
    editor.setTransport('metro')
    editor.clickStation(id(0, 0))
    editor.clickStation(id(3, 4))
    editor.setTool('select')
    for (let station = 1; station <= 18; station++) {
      editor.clickStation(station)
      editor.toggleStart()
    }

    const report = validateMap(JSON.parse(editor.exportJson()))

    expect(report.errors).toEqual([])
    expect(report.valid).toBe(true)
  })
})
