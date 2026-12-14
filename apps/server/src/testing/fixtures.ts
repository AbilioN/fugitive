import { resolve } from 'node:path'

/** A pasta dos mapas de teste: `tiny-city` é a única cidade do catálogo. */
export const FIXTURE_MAPS_DIR = resolve(import.meta.dirname, '../../../../maps/__fixtures__')
