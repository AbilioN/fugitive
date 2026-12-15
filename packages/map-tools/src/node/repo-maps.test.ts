import { BASE_RULES, stationId } from '@foragido/domain'
import { describe, expect, it } from 'vitest'
import { REPO_MAPS_DIR } from './catalog'
import { runCheck } from './cli'
import { loadMapDir } from './map-dir'

async function loadRepoMap(id: string) {
  const loaded = await loadMapDir(`${REPO_MAPS_DIR}/${id}`)
  if (!loaded.ok) throw new Error(`o mapa ${id} deveria carregar`)
  return loaded.value
}

/** Os três tabuleiros do Rio, um para cada tamanho de mesa (ADR-0010). */
const RIO = [
  { id: 'rio-centro-sul', stations: 45, detectives: { min: 2, max: 2 }, rounds: 20 },
  { id: 'rio-de-janeiro', stations: 72, detectives: { min: 3, max: 4 }, rounds: 22 },
  { id: 'grande-rio', stations: 105, detectives: { min: 5, max: 5 }, rounds: 24 },
]

describe('Mapas do repositório', () => {
  it('todas as cidades e os mapas de teste passam na validação (o mesmo que map:check --all)', async () => {
    const lines: string[] = []

    const code = await runCheck(['--all'], {
      cwd: REPO_MAPS_DIR,
      mapsDir: REPO_MAPS_DIR,
      out: (line) => lines.push(line),
    })

    expect(code, lines.join('\n')).toBe(0)
  })

  it.each(RIO)(
    '$id: $stations estações numeradas de 1 em diante, com as regras, os detetives e o crédito',
    async ({ id, stations, detectives, rounds }) => {
      const { map, graph } = await loadRepoMap(id)

      expect(map.stations.map((station) => station.id)).toEqual(
        Array.from({ length: stations }, (_, index) => index + 1),
      )
      expect(map.recommendedDetectives).toEqual(detectives)
      expect(graph.rules.maxRounds).toBe(rounds)
      expect(graph.rules.revealRounds.at(-1)).toBe(rounds)
      expect(map.background.file).toBe('background.webp')
      expect(map.attribution).toContain('ODbL')
    },
  )

  it('os mapas do Rio cobrem de 2 a 5 detetives, um mapa para cada número', async () => {
    const maps = await Promise.all(RIO.map(({ id }) => loadRepoMap(id)))
    const { min, max } = BASE_RULES.detectives

    for (let count = min; count <= max; count++) {
      const suited = maps.filter(({ map }) => {
        const recommended = map.recommendedDetectives
        return recommended && count >= recommended.min && count <= recommended.max
      })
      expect(suited, `${String(count)} detetives`).toHaveLength(1)
    }
  })

  it('no Rio, a barca sai da Praça XV só com o bilhete preto, e o VLT consome bilhete de ônibus', async () => {
    for (const id of ['rio-de-janeiro', 'grande-rio']) {
      const { map, graph } = await loadRepoMap(id)
      const pracaXV = map.stations.find((station) => station.label === 'Praça XV')
      if (!pracaXV) throw new Error(`${id} deveria ter a Praça XV`)
      const ferries = graph
        .routesFrom(stationId(pracaXV.id))
        .filter((route) => route.transport === 'barca')

      expect(ferries.length, id).toBeGreaterThan(0)
      expect(ferries.every((route) => route.ticket === 'black' && route.specialOnly)).toBe(true)
      expect(map.transports.find((transport) => transport.id === 'vlt')).toMatchObject({
        ticket: 'bus',
      })
    }
  })
})
