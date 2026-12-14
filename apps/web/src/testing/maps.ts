import { loadMap, type MapFile } from '@foragido/map-tools'
import tinyCityJson from '../../../../maps/__fixtures__/tiny-city/map.json'
import type { City } from '../api/http'

/** O `map.json` cru do tiny-city, como o servidor o entrega em `GET /maps/tiny-city`. */
export const TINY_CITY_JSON: unknown = tinyCityJson

/** O tiny-city carregado, como o cliente o guarda depois de `loadCity`. */
export function tinyCityLoaded(): City {
  const loaded = loadMap(TINY_CITY_JSON)
  if (!loaded.ok) throw new Error('o fixture tiny-city deveria ser válido')
  return {
    map: loaded.value.map,
    graph: loaded.value.graph,
    backgroundUrl: '/maps/tiny-city/background',
  }
}

export type { MapFile }
