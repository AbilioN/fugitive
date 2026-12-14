import { REPO_MAPS_DIR } from '@foragido/map-tools/node'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { runSim } from './cli'

let dir: string
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'foragido-sim-'))
})
afterEach(() => rm(dir, { recursive: true, force: true }))

async function sim(args: string[]) {
  const lines: string[] = []
  const code = await runSim(args, {
    cwd: dir,
    mapsDir: REPO_MAPS_DIR,
    out: (line) => lines.push(line),
  })
  return { code, output: lines.join('\n') }
}

describe('pnpm sim', () => {
  it('simula partidas entre bots e escreve o relatório com a taxa de vitória do fugitivo', async () => {
    const { code, output } = await sim([
      '--map',
      'tiny-city',
      '--games',
      '8',
      '--seed',
      '7',
      '--report',
      'relatorio.md',
    ])

    expect(code).toBe(0)
    expect(output).toContain('Taxa de vitória do fugitivo')
    const report = await readFile(join(dir, 'relatorio.md'), 'utf8')
    expect(report).toContain('| Detetives |')
    for (const detectives of [2, 3, 4, 5]) {
      expect(report).toMatch(new RegExp(`^\\| ${String(detectives)} \\| 8 \\|`, 'm'))
    }
  })
})
