import type { BasicTicketCounts, BotDifficulty, GameRules } from '@foragido/domain'
import type { Summary } from './simulate'

/** O alvo de equilíbrio do spec: a taxa de vitória do fugitivo entre 40% e 55%. */
export const TARGET = { low: 0.4, high: 0.55 } as const

const DIFFICULTY_LABEL: Readonly<Record<BotDifficulty, string>> = {
  easy: 'Fácil',
  medium: 'Médio',
  hard: 'Difícil',
}

/** O intervalo de confiança de 95% de Wilson para `wins` sucessos em `games` tentativas. */
export function wilsonInterval(wins: number, games: number): [number, number] {
  if (games === 0) return [0, 1]
  const z = 1.96
  const rate = wins / games
  const denominator = 1 + (z * z) / games
  const center = (rate + (z * z) / (2 * games)) / denominator
  const margin =
    (z * Math.sqrt((rate * (1 - rate)) / games + (z * z) / (4 * games * games))) / denominator
  return [Math.max(0, center - margin), Math.min(1, center + margin)]
}

/** Se a taxa está no alvo, abaixo ou acima dele. */
export function targetVerdict(rate: number): 'sim' | 'abaixo' | 'acima' {
  if (rate < TARGET.low) return 'abaixo'
  if (rate > TARGET.high) return 'acima'
  return 'sim'
}

const percent = (value: number) => `${String(Math.round(value * 100))}%`

/** Uma linha por cenário: a taxa do fugitivo, o intervalo, o alvo, os motivos e a duração. */
export function summaryRow(summary: Summary): string {
  const { scenario, games, fugitiveWins, reasons } = summary
  const rate = games === 0 ? 0 : fugitiveWins / games
  const [low, high] = wilsonInterval(fugitiveWins, games)
  const cells = [
    String(scenario.detectives),
    String(games),
    DIFFICULTY_LABEL[scenario.fugitive],
    DIFFICULTY_LABEL[scenario.detectiveBots],
    percent(rate),
    `${String(Math.round(low * 100))}–${percent(high)}`,
    targetVerdict(rate),
    String(reasons.captured),
    String(reasons['fugitive-trapped']),
    String(reasons['fugitive-escaped']),
    String(reasons['detectives-stuck']),
    summary.averageRounds.toFixed(1).replace('.', ','),
  ]
  return `| ${cells.join(' | ')} |`
}

export interface ReportInput {
  readonly map: {
    readonly id: string
    readonly name: string
    /** As regras da cidade (ADR-0010), sem os policiais: esses vêm do cenário. */
    readonly rules: GameRules
    readonly recommendedDetectives: { readonly min: number; readonly max: number } | null
  }
  /** O comando que gerou o relatório, para refazê-lo. */
  readonly command: string
  readonly summaries: readonly Summary[]
}

/** "a, b e c", como se escreve uma lista em português. */
function list(items: readonly string[]): string {
  return items.length < 2
    ? items.join('')
    : `${items.slice(0, -1).join(', ')} e ${items.at(-1) ?? ''}`
}

function tickets({ taxi, bus, metro }: BasicTicketCounts): string[] {
  return [`${String(taxi)} de táxi`, `${String(bus)} de ônibus`, `${String(metro)} de metrô`]
}

/** As regras da cidade, em frases, para ler a tabela com elas. */
function rulesLines(
  rules: GameRules,
  recommended: ReportInput['map']['recommendedDetectives'],
): string[] {
  const black =
    rules.blackTickets === 'one-per-detective'
      ? 'um preto por detetive'
      : `${String(rules.blackTickets)} ${rules.blackTickets === 1 ? 'preto' : 'pretos'}`
  const double = `${String(rules.doubleMoves)} ${rules.doubleMoves === 1 ? 'movimento duplo' : 'movimentos duplos'}`
  const lines = [
    `Regras do mapa: ${String(rules.maxRounds)} rodadas, com aparições nas rodadas ${list(rules.revealRounds.map(String))}.`,
    `Bilhetes de cada detetive: ${list(tickets(rules.detectiveTickets))}.`,
    `Bilhetes do fugitivo: ${list([...tickets(rules.fugitiveTickets), black, double])}.`,
  ]
  if (recommended) {
    const { min, max } = recommended
    lines.push(
      `Indicado para ${min === max ? String(min) : `${String(min)} a ${String(max)}`} detetives.`,
    )
  }
  return lines
}

/** O relatório de equilíbrio em markdown, com a tabela de cenários. */
export function markdownReport({ map, command, summaries }: ReportInput): string {
  const police = new Set(summaries.map((summary) => summary.scenario.police))
  const policeNote =
    police.size === 1 && police.has(0) ? 'Sem policiais.' : `Policiais: ${[...police].join(', ')}.`
  return [
    `# Equilíbrio: ${map.name}`,
    '',
    `Taxa de vitória do fugitivo em partidas entre bots no mapa \`${map.id}\`. ${policeNote}`,
    `O alvo é ${percent(TARGET.low)}–${percent(TARGET.high)}. O intervalo é o de 95% (Wilson).`,
    '',
    ...rulesLines(map.rules, map.recommendedDetectives),
    '',
    `Gerado com \`${command}\`.`,
    '',
    '| Detetives | Partidas | Fugitivo | Bots detetives | Fugitivo vence | Intervalo | No alvo | Captura | Fugitivo preso | Fugitivo escapa | Detetives presos | Rodadas (média) |',
    '| --: | --: | :-- | :-- | --: | :-: | :-: | --: | --: | --: | --: | --: |',
    ...summaries.map(summaryRow),
    '',
  ].join('\n')
}
