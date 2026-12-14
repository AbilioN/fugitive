import type { MapCatalog } from '@foragido/application'
import type { CityGraph } from '@foragido/domain'
import type { FileMapCatalog } from '@foragido/map-tools/node'

/** O port `MapCatalog` sobre as pastas de cidade em disco, com os grafos guardados em memória. */
export function fileMapCatalog(files: FileMapCatalog): MapCatalog {
  const graphs = new Map<string, CityGraph>()
  return {
    async graph(mapId) {
      const cached = graphs.get(mapId)
      if (cached) return cached
      const loaded = await files.load(mapId)
      if (!loaded.ok) return undefined
      graphs.set(mapId, loaded.value.graph)
      return loaded.value.graph
    },
  }
}
