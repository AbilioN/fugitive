import { describe, expect, it } from 'vitest'
import { tinyCityFile } from './testing/fixtures'
import { validateMap, type MapIssue } from './validate'

const codes = (issues: readonly MapIssue[]) => issues.map((issue) => issue.code)

describe('Validação de mapas: erros estruturais (mapas §3)', () => {
  it('o tiny-city não tem erros', () => {
    const report = validateMap(tinyCityFile())

    expect(report.errors).toEqual([])
    expect(report.valid).toBe(true)
    expect(report.map?.id).toBe('tiny-city')
  })

  it('um arquivo fora do esquema é inválido e o erro aponta o campo', () => {
    const map = tinyCityFile()
    const report = validateMap({ ...map, stations: [{ id: 'um', x: 0, y: 0 }] })

    expect(report.valid).toBe(false)
    expect(report.map).toBeUndefined()
    expect(report.errors[0]?.code).toBe('schema')
    expect(report.errors[0]?.message).toContain('stations.0.id')
  })

  it('rejeita estação com id repetido', () => {
    const map = tinyCityFile()
    map.stations.push({ id: 5, x: 900, y: 600 })

    const report = validateMap(map)

    expect(report.valid).toBe(false)
    expect(report.errors).toContainEqual(
      expect.objectContaining({ code: 'duplicate-station', stations: [5] }),
    )
  })

  it('rejeita transporte com id repetido', () => {
    const map = tinyCityFile()
    map.transports.push({ ...map.transports[1], id: 'taxi' } as (typeof map.transports)[number])

    expect(codes(validateMap(map).errors)).toContain('duplicate-transport')
  })

  it('rejeita conexão que cita estação inexistente', () => {
    const map = tinyCityFile()
    map.connections.push({ a: 24, b: 99, transport: 'taxi' })

    expect(validateMap(map).errors).toContainEqual(
      expect.objectContaining({ code: 'unknown-station', stations: [24, 99] }),
    )
  })

  it('rejeita conexão com transporte que não está no catálogo da cidade', () => {
    const map = tinyCityFile()
    map.connections.push({ a: 1, b: 8, transport: 'teleferico' })

    expect(validateMap(map).errors).toContainEqual(
      expect.objectContaining({ code: 'unknown-transport', stations: [1, 8] }),
    )
  })

  it('rejeita conexão de uma estação para ela mesma', () => {
    const map = tinyCityFile()
    map.connections.push({ a: 4, b: 4, transport: 'bus' })

    expect(validateMap(map).errors).toContainEqual(
      expect.objectContaining({ code: 'self-loop', stations: [4] }),
    )
  })

  it('rejeita conexão repetida do mesmo transporte, mesmo com as pontas invertidas', () => {
    const map = tinyCityFile()
    map.connections.push({ a: 2, b: 1, transport: 'taxi' })

    expect(validateMap(map).errors).toContainEqual(
      expect.objectContaining({ code: 'duplicate-connection', stations: [2, 1] }),
    )
  })

  it('aceita várias conexões entre as mesmas estações, uma por transporte', () => {
    const map = tinyCityFile()
    map.connections.push({ a: 1, b: 2, transport: 'bus' })

    expect(validateMap(map).errors).toEqual([])
  })

  it('transporte especial tem de usar bilhete preto, e só ele pode usar bilhete preto', () => {
    const map = tinyCityFile()
    map.transports = map.transports.map((transport) =>
      transport.id === 'ferry' ? { ...transport, specialOnly: false } : transport,
    )

    expect(validateMap(map).errors).toContainEqual(
      expect.objectContaining({ code: 'special-ticket-mismatch' }),
    )
  })
})
