import { validateMap } from '@foragido/map-tools'
import { describe, expect, it } from 'vitest'
import {
  addStation,
  deleteStation,
  exportMap,
  moveStation,
  newMap,
  renumberStation,
  setLabel,
  toggleConnection,
  toggleStart,
} from './document'

const blank = () =>
  newMap({
    id: 'cidade-teste',
    name: 'Cidade Teste',
    width: 1000,
    height: 800,
    background: 'fundo.svg',
  })

/** Um mapa com as estações 1, 2 e 3 em linha. */
function threeStations() {
  let map = blank()
  for (const x of [100, 200, 300]) map = addStation(map, { x, y: 100 }).map
  return map
}

describe('Editor de mapas: documento', () => {
  it('um mapa novo começa sem estações, com o catálogo padrão de transportes e a imagem informada', () => {
    const map = blank()

    expect(map).toMatchObject({
      id: 'cidade-teste',
      name: 'Cidade Teste',
      version: 1,
      background: { file: 'fundo.svg', width: 1000, height: 800 },
      stations: [],
      connections: [],
      startStations: [],
    })
    expect(map.transports.map((transport) => [transport.id, transport.ticket])).toEqual([
      ['taxi', 'taxi'],
      ['bus', 'bus'],
      ['metro', 'metro'],
      ['barca', 'black'],
    ])
  })

  it('numera as estações em sequência, a partir do maior id existente', () => {
    const map = threeStations()
    const added = addStation(deleteStation(map, 2), { x: 400, y: 100 })

    expect(map.stations.map((station) => station.id)).toEqual([1, 2, 3])
    expect(added.id).toBe(4)
  })

  it('as coordenadas viram pixels inteiros da imagem', () => {
    const { map, id } = addStation(blank(), { x: 10.4, y: 20.6 })

    expect(map.stations).toEqual([{ id, x: 10, y: 21 }])
    expect(moveStation(map, id, { x: 99.5, y: 0.2 }).stations).toEqual([{ id, x: 100, y: 0 }])
  })

  it('liga duas estações com o transporte escolhido e desliga ao repetir, em qualquer ordem', () => {
    const linked = toggleConnection(threeStations(), 2, 1, 'taxi')

    expect(linked.connections).toEqual([{ a: 1, b: 2, transport: 'taxi' }])
    expect(toggleConnection(linked, 1, 2, 'taxi').connections).toEqual([])
  })

  it('permite várias conexões entre as mesmas estações, uma por transporte', () => {
    const map = toggleConnection(toggleConnection(threeStations(), 1, 2, 'taxi'), 1, 2, 'bus')

    expect(map.connections).toHaveLength(2)
  })

  it('não liga uma estação a ela mesma', () => {
    const map = threeStations()

    expect(toggleConnection(map, 2, 2, 'taxi')).toBe(map)
  })

  it('renumerar uma estação atualiza as conexões e as estações de início', () => {
    const map = toggleStart(toggleConnection(threeStations(), 1, 2, 'taxi'), 2)

    const renumbered = renumberStation(map, 2, 20)

    expect(renumbered.ok && renumbered.map.stations.map((station) => station.id)).toEqual([
      1, 20, 3,
    ])
    expect(renumbered.ok && renumbered.map.connections).toEqual([
      { a: 1, b: 20, transport: 'taxi' },
    ])
    expect(renumbered.ok && renumbered.map.startStations).toEqual([20])
  })

  it('não renumera para um id já usado nem para um id que não seja inteiro positivo', () => {
    const map = threeStations()

    expect(renumberStation(map, 2, 3)).toEqual({ ok: false, reason: 'id-taken' })
    expect(renumberStation(map, 2, 0)).toEqual({ ok: false, reason: 'invalid-id' })
    expect(renumberStation(map, 2, 1.5)).toEqual({ ok: false, reason: 'invalid-id' })
    expect(renumberStation(map, 9, 10)).toEqual({ ok: false, reason: 'unknown-station' })
  })

  it('dá nome a uma estação e remove o nome quando ele fica vazio', () => {
    const named = setLabel(threeStations(), 1, '  Praça XV ')

    expect(named.stations[0]).toEqual({ id: 1, x: 100, y: 100, label: 'Praça XV' })
    expect(setLabel(named, 1, ' ').stations[0]).toEqual({ id: 1, x: 100, y: 100 })
  })

  it('marca e desmarca estações de início, mantendo a lista em ordem', () => {
    const map = toggleStart(toggleStart(threeStations(), 3), 1)

    expect(map.startStations).toEqual([1, 3])
    expect(toggleStart(map, 3).startStations).toEqual([1])
  })

  it('apagar uma estação remove as conexões dela e a marcação de início', () => {
    let map = toggleConnection(toggleConnection(threeStations(), 1, 2, 'taxi'), 2, 3, 'bus')
    map = toggleStart(map, 2)

    const deleted = deleteStation(map, 2)

    expect(deleted.stations.map((station) => station.id)).toEqual([1, 3])
    expect(deleted.connections).toEqual([])
    expect(deleted.startStations).toEqual([])
  })

  it('as operações nunca alteram o mapa recebido', () => {
    const map = threeStations()
    const before = structuredClone(map)

    addStation(map, { x: 1, y: 1 })
    moveStation(map, 1, { x: 5, y: 5 })
    toggleConnection(map, 1, 2, 'taxi')
    toggleStart(map, 1)
    setLabel(map, 1, 'Nome')
    renumberStation(map, 1, 10)
    deleteStation(map, 1)

    expect(map).toEqual(before)
  })

  it('exporta um JSON estável: tudo em ordem, indentado e com quebra de linha no fim', () => {
    let map = toggleConnection(threeStations(), 3, 2, 'bus')
    map = toggleConnection(map, 2, 1, 'taxi')
    map = toggleConnection(map, 3, 2, 'taxi')
    map = toggleStart(map, 3)
    const renumbered = renumberStation(map, 1, 9)
    if (renumbered.ok) map = renumbered.map

    const json = exportMap(map)
    const parsed = JSON.parse(json) as typeof map

    expect(json.endsWith('}\n')).toBe(true)
    expect(json).toContain('\n  "stations": [')
    expect(Object.keys(parsed)).toEqual([
      'id',
      'name',
      'version',
      'background',
      'transports',
      'stations',
      'connections',
      'startStations',
    ])
    expect(parsed.stations.map((station) => station.id)).toEqual([2, 3, 9])
    expect(parsed.connections).toEqual([
      { a: 2, b: 3, transport: 'taxi' },
      { a: 2, b: 3, transport: 'bus' },
      { a: 2, b: 9, transport: 'taxi' },
    ])
  })

  it('o mapa exportado passa pelo mesmo validador do map:check', () => {
    expect(validateMap(JSON.parse(exportMap(threeStations()))).errors[0]?.code).not.toBe('schema')
  })

  it('preserva as regras, os detetives indicados, o crédito e a escala do mapa (ADR-0010)', () => {
    const map = {
      ...threeStations(),
      rules: { maxRounds: 20, revealRounds: [3, 8, 13, 18, 20] },
      recommendedDetectives: { min: 2, max: 2 },
      attribution: 'Bairros: Prefeitura (ODbL)',
      drawingScale: 0.7,
    }
    const parsed = JSON.parse(exportMap(map)) as typeof map

    expect(Object.keys(parsed).slice(-4)).toEqual([
      'rules',
      'recommendedDetectives',
      'attribution',
      'drawingScale',
    ])
    expect(parsed).toMatchObject({
      rules: map.rules,
      recommendedDetectives: map.recommendedDetectives,
      attribution: map.attribution,
      drawingScale: 0.7,
    })
  })
})
