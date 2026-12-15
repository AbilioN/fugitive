import { describe, expect, it } from 'vitest'
import { pieceColor } from './pieces'

describe('Cores das peças', () => {
  it('cada detetive tem uma cor, em rodízio, e os policiais são cinza', () => {
    expect(pieceColor('detective', 0)).toBe('var(--piece-1)')
    expect(pieceColor('detective', 4)).toBe('var(--piece-5)')
    expect(pieceColor('detective', 5)).toBe('var(--piece-1)')
    expect(pieceColor('police', 2)).toBe('var(--piece-police)')
  })
})
