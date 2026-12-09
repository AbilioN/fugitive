import tinyCityJson from '../../../../maps/__fixtures__/tiny-city/map.json'
import type { MapFile } from '../schema'

/** Uma cópia nova e mutável do `map.json` do tiny-city, para cada teste alterar à vontade. */
export function tinyCityFile(): MapFile {
  return structuredClone(tinyCityJson) as MapFile
}

/** Uma cópia do tiny-city tratada como dado bruto, para testar o que o esquema rejeita. */
export function rawTinyCity(): Record<string, unknown> {
  return structuredClone(tinyCityJson) as Record<string, unknown>
}
