import { BASE_RULES, gameDecider, initialState } from '@foragido/domain'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { copyTinyCity, tempMapsDir } from '../testing/temp-maps'
import { createFileMapCatalog, REPO_MAPS_DIR } from './catalog'

let maps: Awaited<ReturnType<typeof tempMapsDir>>
beforeEach(async () => {
  maps = await tempMapsDir()
})
afterEach(() => maps.cleanup())

describe('Catálogo de mapas em disco (mapas §5)', () => {
  it('uma nova cidade é só uma pasta com map.json: entra no catálogo e roda uma partida', async () => {
    await copyTinyCity(maps.dir, 'nova-cidade', (map) => ({
      ...map,
      id: 'nova-cidade',
      name: 'Nova Cidade',
    }))
    const catalog = createFileMapCatalog(maps.dir)

    expect(await catalog.list()).toEqual([
      {
        id: 'nova-cidade',
        name: 'Nova Cidade',
        stations: 24,
        rounds: 24,
        recommendedDetectives: null,
      },
    ])

    const loaded = await catalog.load('nova-cidade')
    if (!loaded.ok) throw new Error('a nova cidade deveria carregar')
    const { graph } = loaded.value
    const [fugitive, first, second] = graph.startStations
    const game = gameDecider(graph)
    const started = game.decide(initialState, {
      type: 'StartGame',
      rules: BASE_RULES,
      fugitive: fugitive as (typeof graph.startStations)[number],
      detectives: [
        { id: 'd1', kind: 'detective', station: first as (typeof graph.startStations)[number] },
        { id: 'd2', kind: 'detective', station: second as (typeof graph.startStations)[number] },
      ],
    })

    expect(started.ok).toBe(true)
  })

  it('lista as cidades em ordem de nome e ignora pastas de apoio (_ ou .) e pastas sem map.json', async () => {
    await copyTinyCity(maps.dir, 'zeta', (map) => ({ ...map, id: 'zeta', name: 'Zeta' }))
    await copyTinyCity(maps.dir, 'alfa', (map) => ({ ...map, id: 'alfa', name: 'Alfa' }))
    await copyTinyCity(maps.dir, '__fixtures__')
    await mkdir(join(maps.dir, 'rascunho'))

    expect((await createFileMapCatalog(maps.dir).list()).map((map) => map.id)).toEqual([
      'alfa',
      'zeta',
    ])
  })

  it('o resumo da cidade traz as rodadas e os detetives indicados (ADR-0010)', async () => {
    await copyTinyCity(maps.dir, 'variante', (map) => ({
      ...map,
      id: 'variante',
      name: 'Variante',
      rules: { maxRounds: 20, revealRounds: [3, 8, 13, 18, 20] },
      recommendedDetectives: { min: 2, max: 3 },
    }))

    expect(await createFileMapCatalog(maps.dir).list()).toEqual([
      {
        id: 'variante',
        name: 'Variante',
        stations: 24,
        rounds: 20,
        recommendedDetectives: { min: 2, max: 3 },
      },
    ])
  })

  it('não lista cidades com erro de validação', async () => {
    await copyTinyCity(maps.dir, 'quebrada', (map) => ({
      ...map,
      id: 'quebrada',
      startStations: [],
    }))

    expect(await createFileMapCatalog(maps.dir).list()).toEqual([])
  })

  it('não carrega uma cidade que não existe, nem um id que tenta sair da pasta de mapas', async () => {
    const catalog = createFileMapCatalog(maps.dir)

    expect((await catalog.load('atlantida')).ok).toBe(false)
    expect((await catalog.load('../maps')).ok).toBe(false)
  })

  it('o catálogo padrão lê a pasta maps/ do repositório, sem os fixtures', async () => {
    const ids = (await createFileMapCatalog(REPO_MAPS_DIR).list()).map((map) => map.id)

    expect(ids).toContain('rio-de-janeiro')
    expect(ids).not.toContain('tiny-city')
  })
})
