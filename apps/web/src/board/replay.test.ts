import type { ReplayDto } from '@foragido/contracts'
import { describe, expect, it } from 'vitest'
import { replayFrame } from './replay'

const replay: ReplayDto = {
  start: {
    fugitive: 1,
    pieces: [
      { id: 'detective-1', station: 9 },
      { id: 'detective-2', station: 12 },
    ],
  },
  moves: [
    { round: 1, piece: 'fugitive', from: 1, to: 2, ticket: 'taxi' },
    { round: 1, piece: 'detective-1', from: 9, to: 10, ticket: 'taxi' },
    { round: 1, piece: 'detective-2', from: 12, to: 11, ticket: 'bus' },
    { round: 2, piece: 'fugitive', from: 2, to: 3, ticket: 'black' },
  ],
}

describe('Replay: o quadro de cada lance', () => {
  it('o lance 0 mostra as posições de início', () => {
    const frame = replayFrame(replay, 0)

    expect(frame).toMatchObject({ step: 0, total: 4, fugitive: 1, last: null, trail: [1] })
    expect(Object.fromEntries(frame.pieces)).toEqual({ 'detective-1': 9, 'detective-2': 12 })
  })

  it('cada lance anda uma peça, na ordem da partida', () => {
    const frame = replayFrame(replay, 2)

    expect(frame.fugitive).toBe(2)
    expect(Object.fromEntries(frame.pieces)).toEqual({ 'detective-1': 10, 'detective-2': 12 })
    expect(frame.last).toEqual(replay.moves[1])
  })

  it('o rastro do fugitivo cresce com os lances dele', () => {
    expect(replayFrame(replay, 3).trail).toEqual([1, 2])
    expect(replayFrame(replay, 4).trail).toEqual([1, 2, 3])
  })

  it('o lance pedido fica entre o início e o fim', () => {
    expect(replayFrame(replay, -3).step).toBe(0)
    expect(replayFrame(replay, 99).step).toBe(4)
    expect(replayFrame(replay, 99).fugitive).toBe(3)
  })
})
