import type { MapSummary } from '@foragido/contracts'
import { describe, expect, it } from 'vitest'
import { mapForDetectives } from './map-choice'

const map = (id: string, min: number, max: number): MapSummary => ({
  id,
  name: id,
  stations: 50,
  rounds: 24,
  recommendedDetectives: { min, max },
})

const GRANDE = map('grande-rio', 5, 5)
const RIO = map('rio-de-janeiro', 3, 4)
const CENTRO_SUL = map('rio-centro-sul', 2, 2)
const TINY: MapSummary = {
  id: 'tiny-city',
  name: 'Tiny City',
  stations: 24,
  rounds: 24,
  recommendedDetectives: null,
}
const MAPS = [GRANDE, RIO, CENTRO_SUL, TINY]

describe('Mapa sugerido pelo número de detetives (ADR-0010)', () => {
  it('troca para o mapa indicado quando o atual não é indicado para esse número', () => {
    expect(mapForDetectives(MAPS, 2, 'rio-de-janeiro')).toBe('rio-centro-sul')
    expect(mapForDetectives(MAPS, 5, 'rio-de-janeiro')).toBe('grande-rio')
    expect(mapForDetectives(MAPS, 3, 'grande-rio')).toBe('rio-de-janeiro')
  })

  it('mantém o mapa atual quando ele é indicado para esse número', () => {
    expect(mapForDetectives(MAPS, 3, 'rio-de-janeiro')).toBe('rio-de-janeiro')
    expect(mapForDetectives(MAPS, 4, 'rio-de-janeiro')).toBe('rio-de-janeiro')
  })

  it('um mapa que não diz para quantos detetives foi feito serve para qualquer número', () => {
    expect(mapForDetectives(MAPS, 5, 'tiny-city')).toBe('tiny-city')
  })

  it('sem nenhum mapa indicado para esse número, fica o atual', () => {
    expect(mapForDetectives([GRANDE, CENTRO_SUL], 3, 'grande-rio')).toBe('grande-rio')
  })

  it('sem mapa escolhido, fica o primeiro indicado ou, sem nenhum, o primeiro da lista', () => {
    expect(mapForDetectives(MAPS, 2, '')).toBe('rio-centro-sul')
    expect(mapForDetectives([GRANDE, RIO], 2, '')).toBe('grande-rio')
    expect(mapForDetectives([], 2, '')).toBe('')
  })

  it('enquanto o número de detetives não é válido, nada muda', () => {
    expect(mapForDetectives(MAPS, Number.NaN, 'grande-rio')).toBe('grande-rio')
  })
})
