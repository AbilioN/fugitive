import { describe, expect, it } from 'vitest'
import { REPO_MAPS_DIR } from './catalog'
import { runCheck } from './cli'
import { loadMapDir } from './map-dir'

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

  it('o Rio provisório tem metrô raro, VLT com bilhete de ônibus e barca só com bilhete preto', async () => {
    const loaded = await loadMapDir(`${REPO_MAPS_DIR}/rio-de-janeiro`)
    if (!loaded.ok) throw new Error('o Rio deveria carregar')
    const { map, report } = loaded.value
    const ticketOf = (id: string) => map.transports.find((transport) => transport.id === id)

    expect(report.metrics?.metroCoverage).toBeGreaterThanOrEqual(0.1)
    expect(report.metrics?.metroCoverage).toBeLessThanOrEqual(0.15)
    expect(ticketOf('vlt')).toMatchObject({ ticket: 'bus' })
    expect(ticketOf('barca')).toMatchObject({ ticket: 'black', specialOnly: true })
    expect(report.warnings.map((warning) => warning.code)).not.toContain('start-stations-too-close')
  })
})
