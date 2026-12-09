import { rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { copyTinyCity, tempMapsDir, TINY_CITY_DIR } from '../testing/temp-maps'
import { loadMapDir, readMapDir } from './map-dir'

let maps: Awaited<ReturnType<typeof tempMapsDir>>
beforeEach(async () => {
  maps = await tempMapsDir()
})
afterEach(() => maps.cleanup())

const codes = async (dir: string) => (await readMapDir(dir)).errors.map((issue) => issue.code)

describe('Pacote de cidade em disco (mapas §1)', () => {
  it('a pasta do tiny-city é um pacote válido', async () => {
    const report = await readMapDir(TINY_CITY_DIR)

    expect(report.errors).toEqual([])
    expect(report.valid).toBe(true)
  })

  it('a pasta precisa ter o map.json', async () => {
    expect(await codes(maps.dir)).toEqual(['file-missing'])
  })

  it('o map.json precisa ser JSON válido', async () => {
    const dir = await copyTinyCity(maps.dir, 'quebrado')
    await writeFile(join(dir, 'map.json'), '{ "id": ')

    expect(await codes(dir)).toEqual(['invalid-json'])
  })

  it('a imagem de fundo citada no map.json precisa existir na pasta', async () => {
    const dir = await copyTinyCity(maps.dir, 'sem-fundo')
    await rm(join(dir, 'background.svg'))

    const report = await readMapDir(dir)

    expect(report.errors).toEqual([
      expect.objectContaining({
        code: 'file-missing',
        message: expect.stringContaining('background.svg') as unknown,
      }),
    ])
  })

  it('o id do mapa é o nome da pasta', async () => {
    const dir = await copyTinyCity(maps.dir, 'outro-nome', (map) => map)

    expect(await codes(dir)).toEqual(['id-mismatch'])
  })

  it('carrega o pacote válido com o grafo e o caminho da imagem de fundo', async () => {
    const dir = await copyTinyCity(maps.dir, 'nova-cidade')

    const loaded = await loadMapDir(dir)

    expect(loaded.ok && loaded.value.graph.id).toBe('nova-cidade')
    expect(loaded.ok && loaded.value.backgroundPath).toBe(join(dir, 'background.svg'))
  })

  it('não carrega um pacote com erro', async () => {
    expect((await loadMapDir(maps.dir)).ok).toBe(false)
  })
})
