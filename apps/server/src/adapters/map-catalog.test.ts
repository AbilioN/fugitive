import { resolve } from 'node:path'
import { createFileMapCatalog } from '@foragido/map-tools/node'
import { describe, expect, it } from 'vitest'
import { fileMapCatalog } from './map-catalog'

const FIXTURES = resolve(import.meta.dirname, '../../../../maps/__fixtures__')

describe('Catálogo de mapas (adapter do port MapCatalog)', () => {
  it('carrega o grafo de uma cidade da pasta de mapas', async () => {
    const maps = fileMapCatalog(createFileMapCatalog(FIXTURES))

    expect((await maps.graph('tiny-city'))?.id).toBe('tiny-city')
  })

  it('não encontra cidades que não existem, nem ids fora do formato', async () => {
    const maps = fileMapCatalog(createFileMapCatalog(FIXTURES))

    expect(await maps.graph('atlantida')).toBeUndefined()
    expect(await maps.graph('../tiny-city')).toBeUndefined()
  })

  it('guarda o grafo depois da primeira leitura', async () => {
    const maps = fileMapCatalog(createFileMapCatalog(FIXTURES))

    expect(await maps.graph('tiny-city')).toBe(await maps.graph('tiny-city'))
  })
})
