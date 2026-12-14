import { stationId } from '@foragido/domain'
import { aGraph } from '@foragido/domain/testing'
import { describe, expect, it } from 'vitest'
import { detectiveDistances } from './distances'

// 1 —táxi— 2 —ônibus— 3 ~barca~ 4     5 (isolada)
const graph = aGraph().withTaxi(1, 2).withBus(2, 3).withFerry(3, 4).withStations(5).build()
const s = stationId

describe('Distâncias para os detetives', () => {
  it('contam lances por qualquer transporte comum', () => {
    const distances = detectiveDistances(graph)

    expect(distances.between(s(1), s(1))).toBe(0)
    expect(distances.between(s(1), s(2))).toBe(1)
    expect(distances.between(s(1), s(3))).toBe(2)
    expect(distances.between(s(3), s(1))).toBe(2)
  })

  it('a barca não encurta caminho: só o fugitivo pode usá-la', () => {
    expect(detectiveDistances(graph).between(s(1), s(4))).toBe(Number.POSITIVE_INFINITY)
  })

  it('uma estação sem caminho fica a distância infinita', () => {
    expect(detectiveDistances(graph).between(s(1), s(5))).toBe(Number.POSITIVE_INFINITY)
  })

  it('são calculadas uma vez por grafo', () => {
    expect(detectiveDistances(graph)).toBe(detectiveDistances(graph))
  })
})
