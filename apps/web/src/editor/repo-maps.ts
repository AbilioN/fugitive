import { MapFileSchema, type MapFile } from '@foragido/map-tools'

/**
 * Os mapas da pasta `maps/` do repositório, para abrir direto no editor (só em desenvolvimento:
 * o editor não entra no build de produção).
 */
export interface RepoMap {
  readonly id: string
  readonly name: string
  /** Mapas de `maps/__fixtures__/`, usados nos testes. */
  readonly fixture: boolean
  readonly map: MapFile
  readonly backgroundUrl?: string
}

const files = import.meta.glob<unknown>(
  ['../../../../maps/*/map.json', '../../../../maps/__fixtures__/*/map.json'],
  { eager: true, import: 'default' },
)
const images = import.meta.glob<string>(
  [
    '../../../../maps/*/*.{svg,png,webp,jpg}',
    '../../../../maps/__fixtures__/*/*.{svg,png,webp,jpg}',
  ],
  { eager: true, query: '?url', import: 'default' },
)

export const REPO_MAPS: readonly RepoMap[] = Object.entries(files)
  .flatMap(([path, json]): RepoMap[] => {
    const parsed = MapFileSchema.safeParse(json)
    if (!parsed.success) return []
    const map = parsed.data
    const folder = path.slice(0, path.lastIndexOf('/'))
    return [
      {
        id: map.id,
        name: map.name,
        fixture: path.includes('/__fixtures__/'),
        map,
        backgroundUrl: images[`${folder}/${map.background.file}`],
      },
    ]
  })
  .sort((x, y) => Number(x.fixture) - Number(y.fixture) || x.name.localeCompare(y.name, 'pt-BR'))
