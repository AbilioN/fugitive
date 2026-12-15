import {
  markdownReport,
  runSimulation,
  seededRandom,
  targetVerdict,
  wilsonInterval,
  type Scenario,
  type SimulationError,
  type Summary,
} from '@foragido/bots'
import { BASE_RULES, BOT_DIFFICULTIES, type BotDifficulty } from '@foragido/domain'
import { loadMapDir, type MapPackage } from '@foragido/map-tools/node'
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

export interface SimIo {
  /** De onde o comando foi chamado: caminhos relativos partem daqui. */
  readonly cwd: string
  /** A pasta `maps/`, onde os ids de cidade são procurados. */
  readonly mapsDir: string
  readonly out: (line: string) => void
}

const USAGE = [
  'Uso: pnpm sim --map <cidade|pasta> [opções]',
  '  --map <cidade|pasta>      id (ou começo do id) de uma cidade em maps/, ou uma pasta',
  '  --games <n>               partidas por cenário (padrão: 1000)',
  '  --detectives <n|a-b>      detetives, ex.: 4 ou 2-5 (padrão: 2-5)',
  '  --police <n>              policiais do modo policial (padrão: 0)',
  '  --fugitive <dificuldade>  easy, medium ou hard (padrão: hard)',
  '  --detective-bots <dif.>   easy, medium ou hard (padrão: hard)',
  '  --matrix                  cruza as 3 dificuldades dos dois lados',
  '  --seed <n>                semente do sorteio (padrão: 1)',
  '  --report <arquivo.md>     escreve o relatório em markdown',
]

const FIXTURES = '__fixtures__'
/** A seção escrita à mão no fim do relatório, que sobrevive quando ele é gerado de novo. */
const READING_HEADING = '## Leitura'

interface Options {
  readonly map: string
  readonly games: number
  readonly detectives: readonly number[]
  readonly police: number
  readonly pairs: readonly (readonly [BotDifficulty, BotDifficulty])[]
  readonly seed: number
  readonly report: string | undefined
}

/** Simula partidas entre bots e imprime a taxa de vitória do fugitivo. Devolve o código de saída. */
export async function runSim(args: readonly string[], io: SimIo): Promise<number> {
  const options = parseOptions(args)
  if (!options) {
    USAGE.forEach((line) => {
      io.out(line)
    })
    return 2
  }
  const dir = await resolveCity(options.map, io)
  const loaded = dir ? await loadMapDir(dir) : null
  if (!loaded) {
    io.out(`Não achei a cidade "${options.map}" em ${io.mapsDir}.`)
    return 1
  }
  if (!loaded.ok) {
    io.out(`A cidade "${options.map}" tem erros: rode pnpm map:check ${options.map}.`)
    return 1
  }
  const city = loaded.value
  io.out(
    `${city.map.name} (${city.map.id}): ${String(options.games)} partidas por cenário, semente ${String(options.seed)}`,
  )

  const summaries: Summary[] = []
  for (const detectives of options.detectives) {
    for (const [fugitive, detectiveBots] of options.pairs) {
      const scenario: Scenario = { detectives, police: options.police, fugitive, detectiveBots }
      // Cada cenário parte da mesma semente: dá para comparar cenários com os mesmos sorteios.
      const simulated = runSimulation(city.graph, scenario, {
        games: options.games,
        random: seededRandom(options.seed),
      })
      if (!simulated.ok) {
        io.out(describeError(simulated.error))
        return 1
      }
      summaries.push(simulated.value)
      io.out(describeSummary(simulated.value))
    }
  }

  if (options.report) {
    const path = resolve(io.cwd, options.report)
    await mkdir(dirname(path), { recursive: true })
    const reading = await handWrittenReading(path)
    const generated = report(city, args, summaries)
    await writeFile(path, reading ? `${generated}\n${reading}` : generated)
    io.out(`Relatório em ${options.report}`)
  }
  return 0
}

function report(city: MapPackage, args: readonly string[], summaries: readonly Summary[]) {
  return markdownReport({
    map: {
      id: city.map.id,
      name: city.map.name,
      rules: city.graph.rules,
      recommendedDetectives: city.map.recommendedDetectives ?? null,
    },
    command: ['pnpm sim', ...args].join(' '),
    summaries,
  })
}

/** A seção de leitura do relatório que já existe em `path`, do título até o fim. */
async function handWrittenReading(path: string): Promise<string | null> {
  let existing: string
  try {
    existing = await readFile(path, 'utf8')
  } catch {
    return null
  }
  const start = existing.search(new RegExp(`^${READING_HEADING}$`, 'm'))
  return start < 0 ? null : existing.slice(start)
}

function parseOptions(args: readonly string[]): Options | null {
  let values
  try {
    ;({ values } = parseArgs({
      args: [...args],
      strict: true,
      allowPositionals: false,
      options: {
        map: { type: 'string' },
        games: { type: 'string', default: '1000' },
        detectives: { type: 'string', default: '2-5' },
        police: { type: 'string', default: '0' },
        fugitive: { type: 'string', default: 'hard' },
        'detective-bots': { type: 'string', default: 'hard' },
        matrix: { type: 'boolean', default: false },
        seed: { type: 'string', default: '1' },
        report: { type: 'string' },
      },
    }))
  } catch {
    return null
  }
  const games = count(values.games)
  const detectives = range(values.detectives)
  const police = count(values.police)
  const seed = count(values.seed)
  const fugitive = difficulty(values.fugitive)
  const detectiveBots = difficulty(values['detective-bots'])
  if (!values.map || !games || !detectives || police === null || seed === null) return null
  if (!fugitive || !detectiveBots) return null
  const pairs = values.matrix
    ? BOT_DIFFICULTIES.flatMap((f) => BOT_DIFFICULTIES.map((d) => [f, d] as const))
    : [[fugitive, detectiveBots] as const]
  return { map: values.map, games, detectives, police, pairs, seed, report: values.report }
}

/** Um inteiro não negativo, ou `null`. Quem exige ao menos um testa o zero como falso. */
function count(text: string): number | null {
  return /^\d+$/.test(text) ? Number(text) : null
}

/** `4` ou `2-5`, dentro do que as regras aceitam. */
function range(text: string): number[] | null {
  const match = /^(\d+)(?:-(\d+))?$/.exec(text)
  if (!match) return null
  const low = Number(match[1])
  const high = Number(match[2] ?? match[1])
  const { min, max } = BASE_RULES.detectives
  if (low < min || high > max || low > high) return null
  return Array.from({ length: high - low + 1 }, (_, i) => low + i)
}

function difficulty(text: string): BotDifficulty | null {
  return BOT_DIFFICULTIES.find((known) => known === text) ?? null
}

/** A pasta da cidade: um caminho, um id de `maps/` (ou dos fixtures) ou o começo de um id. */
async function resolveCity(arg: string, { cwd, mapsDir }: SimIo): Promise<string | null> {
  if (arg.startsWith('.') || /[/\\]/.test(arg)) return resolve(cwd, arg)
  const cities = [
    ...(await subdirectories(mapsDir))
      .filter((name) => !/^[_.]/.test(name))
      .map((name) => ({ name, dir: join(mapsDir, name) })),
    ...(await subdirectories(join(mapsDir, FIXTURES))).map((name) => ({
      name,
      dir: join(mapsDir, FIXTURES, name),
    })),
  ]
  const exact = cities.find((city) => city.name === arg)
  if (exact) return exact.dir
  const byPrefix = cities.filter((city) => city.name.startsWith(arg))
  return byPrefix.length === 1 && byPrefix[0] ? byPrefix[0].dir : null
}

async function subdirectories(dir: string): Promise<string[]> {
  try {
    if (!(await stat(dir)).isDirectory()) return []
  } catch {
    return []
  }
  const entries = await readdir(dir, { withFileTypes: true })
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
}

const LABEL: Readonly<Record<BotDifficulty, string>> = {
  easy: 'fácil',
  medium: 'médio',
  hard: 'difícil',
}

function describeSummary(summary: Summary): string {
  const { scenario, games, fugitiveWins } = summary
  const rate = games === 0 ? 0 : fugitiveWins / games
  const [low, high] = wilsonInterval(fugitiveWins, games)
  const pct = (value: number) => `${String(Math.round(value * 100))}%`
  const verdict = { sim: 'no alvo', abaixo: 'abaixo do alvo', acima: 'acima do alvo' }[
    targetVerdict(rate)
  ]
  const police = scenario.police > 0 ? ` + ${String(scenario.police)} policiais` : ''
  return (
    `  ${String(scenario.detectives)} detetives${police}, fugitivo ${LABEL[scenario.fugitive]} × ` +
    `detetives ${LABEL[scenario.detectiveBots]}: Taxa de vitória do fugitivo ${pct(rate)} ` +
    `(${pct(low)}–${pct(high)}), ${verdict}; ${summary.averageRounds.toFixed(1).replace('.', ',')} rodadas em média`
  )
}

function describeError(error: SimulationError): string {
  switch (error.type) {
    case 'NotEnoughStartStations':
      return `A cidade só tem ${String(error.available)} estações de início, e o cenário pede ${String(error.requested)}.`
    case 'BotMoveRejected':
      return `Um bot propôs um lance que o jogo recusou (${error.error.type}): ${JSON.stringify(error.command)}`
  }
}
