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

describe('Validação de mapas: táxi (mapas §3)', () => {
  it('o grafo só de táxi precisa ser conexo, para o detetive sempre chegar a qualquer estação', () => {
    const map = tinyCityFile()
    map.stations.push({ id: 25, x: 900, y: 650 }, { id: 26, x: 980, y: 650 })
    map.connections.push(
      { a: 25, b: 26, transport: 'taxi' },
      // Ônibus não conta: a ilha 25–26 continua fora do alcance do táxi.
      { a: 24, b: 25, transport: 'bus' },
    )

    expect(validateMap(map).errors).toEqual([
      expect.objectContaining({ code: 'taxi-disconnected', stations: [25, 26] }),
    ])
  })

  it('toda estação precisa de pelo menos uma conexão de táxi', () => {
    const map = tinyCityFile()
    map.connections = map.connections.filter(
      (connection) => !(connection.b === 24 && connection.transport === 'taxi'),
    )
    map.connections.push({ a: 23, b: 24, transport: 'bus' })

    expect(validateMap(map).errors).toEqual([
      expect.objectContaining({ code: 'station-without-taxi', stations: [24] }),
    ])
  })

  it('qualquer transporte da cidade que consome bilhete de táxi conta como táxi', () => {
    const map = tinyCityFile()
    map.transports.push({
      id: 'mototaxi',
      label: 'Mototáxi',
      ticket: 'taxi',
      color: '#2A6FB0',
      specialOnly: false,
    })
    map.connections = map.connections.map((connection) =>
      connection.b === 24 ? { ...connection, transport: 'mototaxi' } : connection,
    )

    expect(validateMap(map).errors).toEqual([])
  })
})

describe('Validação de mapas: estações de início (mapas §3)', () => {
  it('as estações de início precisam existir', () => {
    const map = tinyCityFile()
    map.startStations.push(99)

    expect(validateMap(map).errors).toEqual([
      expect.objectContaining({ code: 'unknown-start-station', stations: [99] }),
    ])
  })

  it('uma estação de início não aparece duas vezes', () => {
    const map = tinyCityFile()
    map.startStations.push(1)

    expect(validateMap(map).errors).toEqual([
      expect.objectContaining({ code: 'duplicate-start-station', stations: [1] }),
    ])
  })

  it('são pelo menos 18 estações de início', () => {
    const map = tinyCityFile()
    map.startStations = map.startStations.slice(0, 17)

    expect(codes(validateMap(map).errors)).toEqual(['too-few-start-stations'])
  })

  it('o mínimo de estações de início é configurável', () => {
    const map = tinyCityFile()
    map.startStations = map.startStations.slice(0, 6)

    expect(validateMap(map, { minStartStations: 6 }).errors).toEqual([])
  })
})

describe('Validação de mapas: coordenadas (mapas §2)', () => {
  it('toda estação fica dentro da imagem de fundo', () => {
    const map = tinyCityFile()
    map.stations.push({ id: 25, x: 1001, y: 650 }, { id: 26, x: 500, y: -1 })
    map.connections.push({ a: 24, b: 25, transport: 'taxi' }, { a: 3, b: 26, transport: 'taxi' })

    expect(validateMap(map).errors).toEqual([
      expect.objectContaining({ code: 'out-of-bounds', stations: [25, 26] }),
    ])
  })

  it('a borda da imagem ainda vale', () => {
    const map = tinyCityFile()
    map.stations.push({ id: 25, x: 1000, y: 700 })
    map.connections.push({ a: 24, b: 25, transport: 'taxi' })

    expect(validateMap(map).errors).toEqual([])
  })
})

describe('Validação de mapas: avisos (mapas §3 e §4)', () => {
  it('avisos não invalidam o mapa: o tiny-city é válido, com um beco e inícios próximos', () => {
    const report = validateMap(tinyCityFile())

    expect(report.valid).toBe(true)
    expect(codes(report.warnings)).toEqual(['dead-end', 'start-stations-too-close'])
  })

  it('avisa sobre beco sem saída (estação com um vizinho só)', () => {
    expect(validateMap(tinyCityFile()).warnings).toContainEqual(
      expect.objectContaining({ code: 'dead-end', stations: [24] }),
    )
  })

  it('várias conexões para o mesmo vizinho ainda formam um beco', () => {
    const map = tinyCityFile()
    map.connections.push({ a: 23, b: 24, transport: 'bus' })

    expect(validateMap(map).warnings).toContainEqual(
      expect.objectContaining({ code: 'dead-end', stations: [24] }),
    )
  })

  it('avisa sobre estações sobrepostas (mais perto que 30 px, configurável)', () => {
    const map = tinyCityFile()
    map.stations.push({ id: 25, x: 140, y: 140 })
    map.connections.push({ a: 1, b: 25, transport: 'taxi' }, { a: 2, b: 25, transport: 'taxi' })

    expect(validateMap(map).warnings).toContainEqual(
      expect.objectContaining({ code: 'overlapping-stations', stations: [1, 25] }),
    )
    expect(codes(validateMap(map, { overlapPx: 20 }).warnings)).not.toContain(
      'overlapping-stations',
    )
  })

  it('avisa quando o metrô atende fora de 10–15% das estações (o metrô é raro e poderoso)', () => {
    const map = tinyCityFile()
    map.connections = map.connections.filter(
      (connection) => !(connection.a === 14 && connection.b === 22),
    )

    expect(validateMap(map).warnings).toContainEqual(
      expect.objectContaining({ code: 'metro-coverage' }),
    )
    expect(codes(validateMap(map, { metroCoverage: [0.05, 0.15] }).warnings)).not.toContain(
      'metro-coverage',
    )
  })

  it('avisa sobre estações de início a menos de 2 movimentos de táxi uma da outra', () => {
    const map = tinyCityFile()

    expect(validateMap(map).warnings).toContainEqual(
      expect.objectContaining({
        code: 'start-stations-too-close',
        stations: expect.arrayContaining([3, 4]) as unknown,
      }),
    )
    map.startStations = [1, 3, 5, 13, 15, 17]
    expect(codes(validateMap(map, { minStartStations: 6 }).warnings)).toEqual(['dead-end'])
  })

  it('avisa quando há mais de 3 conexões especiais (a barca é rota de fuga, não malha)', () => {
    const map = tinyCityFile()
    map.connections.push(
      { a: 1, b: 24, transport: 'ferry' },
      { a: 6, b: 19, transport: 'ferry' },
      { a: 12, b: 13, transport: 'ferry' },
    )

    expect(validateMap(map).warnings).toContainEqual(
      expect.objectContaining({ code: 'too-many-special-connections' }),
    )
    expect(codes(validateMap(map, { maxSpecialConnections: 4 }).warnings)).not.toContain(
      'too-many-special-connections',
    )
  })
})

describe('Validação de mapas: variantes (ADR-0010)', () => {
  it('as regras próprias da cidade precisam valer sobre as regras base', () => {
    const report = validateMap({ ...tinyCityFile(), rules: { maxRounds: 20 } })

    expect(report.valid).toBe(false)
    expect(codes(report.errors)).toEqual(['invalid-rules'])
    expect(report.errors[0]?.message).toContain('aparição')
  })

  it('aceita regras próprias coerentes', () => {
    const rules = { maxRounds: 20, revealRounds: [3, 8, 13, 18, 20] }

    expect(validateMap({ ...tinyCityFile(), rules }).errors).toEqual([])
  })

  it('os detetives indicados ficam entre 2 e 5, com o mínimo até o máximo', () => {
    const recommend = (min: number, max: number) =>
      codes(validateMap({ ...tinyCityFile(), recommendedDetectives: { min, max } }).errors)

    expect(recommend(3, 4)).toEqual([])
    expect(recommend(5, 5)).toEqual([])
    expect(recommend(1, 2)).toEqual(['invalid-recommendation'])
    expect(recommend(4, 6)).toEqual(['invalid-recommendation'])
    expect(recommend(4, 3)).toEqual(['invalid-recommendation'])
  })
})
