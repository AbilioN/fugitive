import { err, type Result } from '@foragido/domain'
import { readdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { isMapId, issue, type MapReport } from '../index'
import { loadMapDir, type MapPackage } from './map-dir'

/** A pasta `maps/` do repositório. */
export const REPO_MAPS_DIR = resolve(import.meta.dirname, '../../../../maps')

export interface MapSummary {
  readonly id: string
  readonly name: string
  readonly stations: number
  /** Rodadas da partida na cidade (ADR-0010). */
  readonly rounds: number
  /** Para quantos detetives o mapa foi pensado, ou `null` se ele não diz. */
  readonly recommendedDetectives: { readonly min: number; readonly max: number } | null
}

export interface FileMapCatalog {
  /** As cidades jogáveis: pastas com um `map.json` válido, em ordem de nome. */
  list(): Promise<MapSummary[]>
  load(id: string): Promise<Result<MapPackage, MapReport>>
}

/**
 * Catálogo de cidades lido do disco: cada pasta de `mapsDir` é uma cidade, sem nenhum código
 * novo (mapas §5). Pastas que começam com `_` ou `.` (como `__fixtures__`) ficam de fora.
 */
export function createFileMapCatalog(mapsDir: string = REPO_MAPS_DIR): FileMapCatalog {
  async function load(id: string): Promise<Result<MapPackage, MapReport>> {
    if (!isMapId(id)) {
      return err({
        valid: false,
        errors: [issue('file-missing', `"${id}" não é um id de mapa.`)],
        warnings: [],
      })
    }
    return loadMapDir(join(mapsDir, id))
  }

  async function list(): Promise<MapSummary[]> {
    const entries = await readdir(mapsDir, { withFileTypes: true })
    const ids = entries
      .filter((entry) => entry.isDirectory() && !/^[_.]/.test(entry.name))
      .map((entry) => entry.name)
    const loaded = await Promise.all(ids.map(load))
    return loaded
      .flatMap((result) => (result.ok ? [result.value] : []))
      .map(({ map, graph }) => ({
        id: map.id,
        name: map.name,
        stations: map.stations.length,
        rounds: graph.rules.maxRounds,
        recommendedDetectives: map.recommendedDetectives ?? null,
      }))
      .sort((x, y) => x.name.localeCompare(y.name, 'pt-BR'))
  }

  return { list, load }
}
