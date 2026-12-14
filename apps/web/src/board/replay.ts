import type { ReplayDto } from '@foragido/contracts'

/** Um lance do replay, como o contrato o traz. */
export type ReplayMove = ReplayDto['moves'][number]

/** O tabuleiro depois de `step` lances do replay (0 é o início). */
export interface ReplayFrame {
  readonly step: number
  readonly total: number
  readonly fugitive: number
  /** Estação de cada peça perseguidora, pelo id. */
  readonly pieces: ReadonlyMap<string, number>
  /** As estações do fugitivo até aqui, desde o início. */
  readonly trail: readonly number[]
  /** O último lance aplicado; `null` no início. */
  readonly last: ReplayMove | null
}

/** Aplica os lances em ordem até `step`, que fica entre 0 e o total de lances. */
export function replayFrame(replay: ReplayDto, step: number): ReplayFrame {
  const total = replay.moves.length
  const clamped = Math.min(Math.max(Math.trunc(step), 0), total)
  const pieces = new Map(replay.start.pieces.map((piece) => [piece.id, piece.station]))
  const trail = [replay.start.fugitive]
  const applied = replay.moves.slice(0, clamped)
  for (const move of applied) {
    if (move.piece === 'fugitive') trail.push(move.to)
    else pieces.set(move.piece, move.to)
  }
  return {
    step: clamped,
    total,
    fugitive: trail.at(-1) ?? replay.start.fugitive,
    pieces,
    trail,
    last: applied.at(-1) ?? null,
  }
}
