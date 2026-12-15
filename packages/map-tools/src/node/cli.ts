import { readdir, stat } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'
import { issue, type MapReport } from '../index'
import { readMapDir } from './map-dir'

export interface CheckIo {
  /** De onde o comando foi chamado: caminhos relativos partem daqui. */
  readonly cwd: string
  /** A pasta `maps/`, onde os ids de cidade são procurados. */
  readonly mapsDir: string
  readonly out: (line: string) => void
}

const USAGE = [
  'Uso: pnpm map:check <cidade|pasta>... | --all',
  '  <cidade>  id de uma cidade em maps/ (ou em maps/__fixtures__/), ex.: rio-de-janeiro',
  '  <pasta>   caminho de uma pasta com map.json, ex.: ./maps/rio-de-janeiro',
  '  --all     checa todas as cidades, inclusive as de teste',
]

const FIXTURES = '__fixtures__'

interface Target {
  readonly name: string
  readonly dir?: string
}

/** Valida pacotes de cidade e imprime erros, avisos e métricas. Devolve o código de saída. */
export async function runCheck(args: readonly string[], io: CheckIo): Promise<number> {
  if (args.length === 0) {
    USAGE.forEach((line) => {
      io.out(line)
    })
    return 2
  }
  const targets = args.includes('--all')
    ? await allCities(io.mapsDir)
    : await Promise.all(args.map((arg) => resolveTarget(arg, io)))

  let failed = false
  for (const target of targets) {
    const report = target.dir
      ? await readMapDir(target.dir)
      : notFound(`Não achei a cidade "${target.name}" em ${io.mapsDir}.`)
    printReport(target.name, report, io.out)
    if (!report.valid) failed = true
  }
  return failed ? 1 : 0
}

async function resolveTarget(arg: string, { cwd, mapsDir }: CheckIo): Promise<Target> {
  if (arg.startsWith('.') || /[/\\]/.test(arg)) {
    const dir = resolve(cwd, arg)
    return { name: basename(dir), dir }
  }
  for (const dir of [join(mapsDir, arg), join(mapsDir, FIXTURES, arg)]) {
    if (await isDirectory(dir)) return { name: arg, dir }
  }
  return { name: arg }
}

/** As cidades de `maps/` (fora as pastas que começam com `_` ou `.`) e as de `maps/__fixtures__/`. */
async function allCities(mapsDir: string): Promise<Target[]> {
  const cities = (await subdirectories(mapsDir)).filter((name) => !/^[_.]/.test(name))
  const fixtures = await subdirectories(join(mapsDir, FIXTURES))
  return [
    ...cities.map((name) => ({ name, dir: join(mapsDir, name) })),
    ...fixtures.map((name) => ({ name, dir: join(mapsDir, FIXTURES, name) })),
  ]
}

async function subdirectories(dir: string): Promise<string[]> {
  if (!(await isDirectory(dir))) return []
  const entries = await readdir(dir, { withFileTypes: true })
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
}

async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory()
  } catch {
    return false
  }
}

function notFound(message: string): MapReport {
  return { valid: false, errors: [issue('file-missing', message)], warnings: [] }
}

const plural = (count: number, singular: string, pluralForm: string) =>
  `${count} ${count === 1 ? singular : pluralForm}`

function printReport(name: string, report: MapReport, out: (line: string) => void): void {
  const { errors, warnings, metrics, map } = report
  out(
    `${report.valid ? '✔' : '✘'} ${name}: ${plural(errors.length, 'erro', 'erros')}, ${plural(warnings.length, 'aviso', 'avisos')}`,
  )
  for (const error of errors) out(`  erro [${error.code}] ${error.message}`)
  for (const warning of warnings) out(`  aviso [${warning.code}] ${warning.message}`)
  if (!metrics || !map) return
  const byTransport = map.transports
    .map(({ id }) => `${id} ${metrics.connectionsByTransport[id] ?? 0}`)
    .join(', ')
  const { min, max, average } = metrics.degree
  out(
    `  ${metrics.stations} estações, ${metrics.connections} conexões (${byTransport}); ` +
      `graus de ${min} a ${max} (média ${String(average).replace('.', ',')}); ` +
      `metrô em ${Math.round(metrics.metroCoverage * 100)}% das estações; ` +
      `${metrics.startStations} estações de início; ` +
      `${metrics.rounds} rodadas` +
      (map.recommendedDetectives
        ? `; indicado para ${detectiveRange(map.recommendedDetectives)} detetives`
        : ''),
  )
}

/** `3–4`, ou só `5` quando o mapa foi feito para um número só de detetives. */
function detectiveRange({ min, max }: { min: number; max: number }): string {
  return min === max ? String(min) : `${String(min)}–${String(max)}`
}
