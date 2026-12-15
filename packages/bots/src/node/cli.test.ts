import { REPO_MAPS_DIR } from '@foragido/map-tools/node'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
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

  it('acha a cidade pelo começo do id', async () => {
    const { code, output } = await sim(['--map', 'grande', '--games', '2', '--detectives', '3'])

    expect(code).toBe(0)
    expect(output).toContain('Grande Rio (grande-rio)')
  })

  it('roda só a faixa de detetives pedida', async () => {
    const { code } = await sim([
      '--map',
      'tiny-city',
      '--games',
      '2',
      '--detectives',
      '3-4',
      '--report',
      'faixa.md',
    ])

    expect(code).toBe(0)
    const report = await readFile(join(dir, 'faixa.md'), 'utf8')
    expect(report.match(/^\| \d \| 2 \|/gm)).toEqual(['| 3 | 2 |', '| 4 | 2 |'])
  })

  it('com --matrix, cruza as 3 dificuldades do fugitivo com as 3 dos detetives', async () => {
    const { code } = await sim([
      '--map',
      'tiny-city',
      '--games',
      '2',
      '--detectives',
      '4',
      '--matrix',
      '--report',
      'matriz.md',
    ])

    expect(code).toBe(0)
    const report = await readFile(join(dir, 'matriz.md'), 'utf8')
    expect(report.match(/^\| 4 \| 2 \| \S+ \| \S+ \|/gm)).toHaveLength(9)
    expect(report).toContain('| 4 | 2 | Fácil | Difícil |')
  })

  it('a mesma semente dá a mesma tabela', async () => {
    const args = ['--map', 'tiny-city', '--games', '6', '--seed', '11', '--report']
    await sim([...args, 'a.md'])
    await sim([...args, 'b.md'])
    const table = async (file: string) =>
      (await readFile(join(dir, file), 'utf8')).split('\n').filter((line) => line.startsWith('|'))

    expect(await table('a.md')).toEqual(await table('b.md'))
  })

  it('regerar o relatório troca a tabela e mantém a leitura escrita à mão', async () => {
    const args = ['--map', 'tiny-city', '--games', '2', '--detectives', '2', '--report', 'r.md']
    await sim(args)
    const reading = '## Leitura\n\nO fugitivo vence pouco no tiny-city.\n'
    await writeFile(join(dir, 'r.md'), `${await readFile(join(dir, 'r.md'), 'utf8')}\n${reading}`)

    await sim([...args.slice(0, 5), '3', '--report', 'r.md'])

    const report = await readFile(join(dir, 'r.md'), 'utf8')
    expect(report).toMatch(/^\| 3 \| 2 \|/m)
    expect(report).not.toMatch(/^\| 2 \| 2 \|/m)
    expect(report.endsWith(`\n${reading}`)).toBe(true)
  })

  it('avisa quando não acha a cidade', async () => {
    const { code, output } = await sim(['--map', 'atlantida'])

    expect(code).toBe(1)
    expect(output).toContain('Não achei a cidade "atlantida"')
  })

  it.each([
    [[]],
    [['--map', 'tiny-city', '--games', '0']],
    [['--map', 'tiny-city', '--detectives', '7']],
    [['--map', 'tiny-city', '--fugitive', 'genio']],
    [['--map', 'tiny-city', '--police', '-1']],
    [['--map', 'tiny-city', '--sei-la']],
  ])('mostra o uso quando as opções não servem: %j', async (args) => {
    const { code, output } = await sim(args)

    expect(code).toBe(2)
    expect(output).toContain('Uso: pnpm sim')
  })
})
