/** As cores das peças perseguidoras, em rodízio pela ordem delas na partida. */
const PIECE_COLORS = ['--piece-1', '--piece-2', '--piece-3', '--piece-4', '--piece-5'] as const

/** A cor de uma peça perseguidora (no mapa e nos painéis). Os policiais são todos cinza. */
export function pieceColor(kind: 'detective' | 'police', index: number): string {
  if (kind === 'police') return 'var(--piece-police)'
  return `var(${PIECE_COLORS[index % PIECE_COLORS.length] ?? '--piece-1'})`
}
