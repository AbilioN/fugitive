import { describe, expect, it } from 'vitest'
import { MapFileSchema } from './schema'
import { rawTinyCity } from './testing/fixtures'

function parse(input: unknown) {
  return MapFileSchema.safeParse(input)
}

function withTransport(patch: Record<string, unknown>) {
  const map = rawTinyCity()
  const [first, ...rest] = map.transports as Record<string, unknown>[]
  return { ...map, transports: [{ ...first, ...patch }, ...rest] }
}

describe('Esquema do map.json (mapas §2)', () => {
  it('aceita o map.json do tiny-city', () => {
    expect(parse(rawTinyCity()).success).toBe(true)
  })

  it.each(['id', 'name', 'version', 'background', 'transports', 'stations', 'startStations'])(
    'exige o campo "%s"',
    (field) => {
      const map = Object.entries(rawTinyCity()).filter(([key]) => key !== field)

      expect(parse(Object.fromEntries(map)).success).toBe(false)
    },
  )

  it('o id do mapa é um slug em kebab-case, como o nome da pasta (ex.: "rio-de-janeiro")', () => {
    expect(parse({ ...rawTinyCity(), id: 'rio-de-janeiro' }).success).toBe(true)
    expect(parse({ ...rawTinyCity(), id: 'Rio de Janeiro' }).success).toBe(false)
  })

  it('a imagem de fundo informa arquivo, largura e altura em pixels', () => {
    const map = rawTinyCity()

    expect(parse({ ...map, background: { file: 'bg.svg', width: 0, height: 700 } }).success).toBe(
      false,
    )
    expect(parse({ ...map, background: { file: '', width: 1000, height: 700 } }).success).toBe(
      false,
    )
  })

  it('o id da estação é um inteiro positivo', () => {
    const map = rawTinyCity()
    const stations = [{ id: 1.5, x: 10, y: 10 }]

    expect(parse({ ...map, stations }).success).toBe(false)
    expect(parse({ ...map, stations: [{ id: 0, x: 10, y: 10 }] }).success).toBe(false)
  })

  it('cada transporte consome um dos bilhetes do jogo: taxi, bus, metro ou black', () => {
    expect(parse(withTransport({ ticket: 'black', specialOnly: true })).success).toBe(true)
    expect(parse(withTransport({ ticket: 'vlt' })).success).toBe(false)
  })

  it('a cor do transporte é hexadecimal no formato #RRGGBB', () => {
    expect(parse(withTransport({ color: '#4c9be8' })).success).toBe(true)
    expect(parse(withTransport({ color: 'blue' })).success).toBe(false)
  })

  it('aceita padrão de linha e ícone opcionais, para distinguir transportes sem depender da cor', () => {
    expect(parse(withTransport({ pattern: 'dashed', icon: 'car' })).success).toBe(true)
    expect(parse(withTransport({ pattern: 'zigzag' })).success).toBe(false)
  })

  it('a imagem de fundo e a miniatura são arquivos da própria pasta da cidade', () => {
    const map = rawTinyCity()
    const background = (file: string) => ({ ...map, background: { file, width: 10, height: 10 } })

    expect(parse(background('fundo-2.webp')).success).toBe(true)
    expect(parse(background('../outra-cidade/background.svg')).success).toBe(false)
    expect(parse(background('/etc/passwd')).success).toBe(false)
    expect(parse(background('..')).success).toBe(false)
    expect(parse({ ...map, thumbnail: 'imagens\\thumb.webp' }).success).toBe(false)
  })

  it('aceita a miniatura opcional da cidade', () => {
    expect(parse({ ...rawTinyCity(), thumbnail: 'thumbnail.webp' }).success).toBe(true)
  })

  it('rejeita campos desconhecidos, para pegar erros de digitação no arquivo', () => {
    expect(parse({ ...rawTinyCity(), statons: [] }).success).toBe(false)
    expect(parse(withTransport({ lable: 'Táxi' })).success).toBe(false)
  })

  it('aceita regras próprias da cidade, só com os campos que mudam (ADR-0010)', () => {
    const rules = { maxRounds: 20, revealRounds: [3, 8, 13, 18, 20], blackTickets: 2 }

    expect(parse({ ...rawTinyCity(), rules }).success).toBe(true)
    expect(parse({ ...rawTinyCity(), rules: { blackTickets: 'one-per-detective' } }).success).toBe(
      true,
    )
    expect(
      parse({ ...rawTinyCity(), rules: { detectiveTickets: { taxi: 9, bus: 6, metro: 3 } } })
        .success,
    ).toBe(true)
  })

  it('as regras da cidade não mexem nos limites da sala (detetives e policiais)', () => {
    expect(parse({ ...rawTinyCity(), rules: { maxPolice: 1 } }).success).toBe(false)
    expect(parse({ ...rawTinyCity(), rules: { detectives: { min: 2, max: 3 } } }).success).toBe(
      false,
    )
    expect(parse({ ...rawTinyCity(), rules: { doubleMoves: -1 } }).success).toBe(false)
  })

  it('aceita os detetives indicados, o crédito e a escala do desenho, todos opcionais', () => {
    const map = {
      ...rawTinyCity(),
      recommendedDetectives: { min: 3, max: 4 },
      attribution: 'Limites de bairros: Prefeitura do Rio (ODbL)',
      drawingScale: 0.7,
    }

    expect(parse(map).success).toBe(true)
    expect(parse({ ...map, drawingScale: 0 }).success).toBe(false)
    expect(parse({ ...map, attribution: '' }).success).toBe(false)
    expect(parse({ ...map, recommendedDetectives: { min: 3 } }).success).toBe(false)
  })
})
