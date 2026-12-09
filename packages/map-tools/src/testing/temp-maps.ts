import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

export const TINY_CITY_DIR = resolve(import.meta.dirname, '../../../../maps/__fixtures__/tiny-city')

/** Uma pasta `maps/` temporária, apagada no fim do teste. */
export async function tempMapsDir(): Promise<{ dir: string; cleanup: () => Promise<void> }> {
  const dir = await mkdtemp(join(tmpdir(), 'foragido-maps-'))
  return { dir, cleanup: () => rm(dir, { recursive: true, force: true }) }
}

/**
 * Copia o tiny-city para `<mapsDir>/<name>` e, se pedido, ajusta o map.json.
 * Por padrão o id do mapa passa a ser o nome da pasta.
 */
export async function copyTinyCity(
  mapsDir: string,
  name: string,
  edit: (map: Record<string, unknown>) => Record<string, unknown> = (map) => ({ ...map, id: name }),
): Promise<string> {
  const dir = join(mapsDir, name)
  await cp(TINY_CITY_DIR, dir, { recursive: true })
  const file = join(dir, 'map.json')
  const map = JSON.parse(await readFile(file, 'utf8')) as Record<string, unknown>
  await writeFile(file, JSON.stringify(edit(map)))
  return dir
}
