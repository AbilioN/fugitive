import type { MapFile } from '@foragido/map-tools'
import { describe, expect, it } from 'vitest'
import { connectionLines, drawingUnit, transportLegend } from './lines'

// Caracterização: o desenho das conexões saiu do EditorCanvas para ser usado também no tabuleiro.

const map: Pick<MapFile, 'background' | 'stations' | 'transports' | 'connections'> = {
  background: { file: 'bg.svg', width: 1000, height: 500 },
  stations: [
    { id: 1, x: 0, y: 0 },
    { id: 2, x: 100, y: 0 },
  ],
  transports: [
    { id: 'taxi', label: 'Táxi', ticket: 'taxi', color: '#111111', specialOnly: false },
    {
      id: 'metro',
      label: 'Metrô',
      ticket: 'metro',
      color: '#222222',
      specialOnly: false,
      pattern: 'double',
    },
    {
      id: 'bus',
      label: 'Ônibus',
      ticket: 'bus',
      color: '#333333',
      specialOnly: false,
      pattern: 'dashed',
    },
  ],
  connections: [
    { a: 1, b: 2, transport: 'taxi' },
    { a: 2, b: 1, transport: 'metro' },
    { a: 1, b: 2, transport: 'bus' },
    { a: 1, b: 9, transport: 'taxi' },
  ],
}

describe('Desenho das conexões do mapa', () => {
  it('a unidade de desenho acompanha o maior lado da imagem', () => {
    expect(drawingUnit({ background: { file: 'bg.svg', width: 1000, height: 500 } })).toBe(2)
  })

  it('a escala do desenho do mapa aumenta ou diminui as linhas (ADR-0010)', () => {
    const background = { file: 'bg.svg', width: 1000, height: 500 }

    expect(drawingUnit({ background, drawingScale: 0.5 })).toBe(1)
    const [line] = connectionLines({ ...map, drawingScale: 0.5 })
    const [normal] = connectionLines(map)
    expect(line?.width).toBeCloseTo((normal?.width ?? 0) / 2)
  })

  it('conexões paralelas entre as mesmas estações ficam lado a lado, centradas', () => {
    const lines = connectionLines(map)

    expect(lines.map((line) => line.start.y)).toEqual([-4, 0, 4])
    expect(lines.map((line) => line.id)).toEqual(['1-2-taxi', '2-1-metro', '1-2-bus'])
  })

  it('cada transporte tem cor e padrão próprios', () => {
    const [taxi, metro, bus] = connectionLines(map)

    expect(taxi).toMatchObject({ color: '#111111', dash: undefined, double: false, width: 2.2 })
    expect(metro).toMatchObject({ color: '#222222', double: true, width: 3.6 })
    expect(bus).toMatchObject({ color: '#333333', dash: '6 4' })
  })

  it('a legenda traz cada transporte com o mesmo padrão de linha do mapa, numa escala própria', () => {
    expect(transportLegend(map.transports, 2)).toEqual([
      {
        id: 'taxi',
        label: 'Táxi',
        ticket: 'taxi',
        specialOnly: false,
        color: '#111111',
        width: 2.2,
        dash: undefined,
        double: false,
      },
      {
        id: 'metro',
        label: 'Metrô',
        ticket: 'metro',
        specialOnly: false,
        color: '#222222',
        width: 3.6,
        dash: undefined,
        double: true,
      },
      {
        id: 'bus',
        label: 'Ônibus',
        ticket: 'bus',
        specialOnly: false,
        color: '#333333',
        width: 2.2,
        dash: '6 4',
        double: false,
      },
    ])
  })

  it('ignora conexões para estações que não existem', () => {
    expect(connectionLines(map)).toHaveLength(3)
  })
})
