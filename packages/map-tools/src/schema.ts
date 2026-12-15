import { TICKET_TYPES } from '@foragido/domain'
import { z } from 'zod'

/** Padrões de linha: distinguem os transportes sem depender só da cor (acessibilidade). */
export const LINE_PATTERNS = ['solid', 'dashed', 'dotted', 'double'] as const
export type LinePattern = (typeof LINE_PATTERNS)[number]

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/
const slug = z.string().regex(SLUG, 'use kebab-case, ex.: "rio-de-janeiro"')

/** Um id de mapa válido é também o nome da pasta da cidade em `maps/`. */
export function isMapId(value: string): boolean {
  return SLUG.test(value)
}

/** Nome de arquivo da própria pasta da cidade: sem barras e sem começar com ponto (nada de `../`). */
const fileName = z
  .string()
  .regex(
    /^[^./\\][^/\\]*$/,
    'use só o nome de um arquivo da pasta da cidade, ex.: "background.svg"',
  )

const stationRef = z.int().positive()
const count = z.int().nonnegative()
const ticketCounts = z.strictObject({ taxi: count, bus: count, metro: count })

/**
 * As regras próprias da cidade (ADR-0010): só o que muda em relação às regras base. A faixa de
 * detetives e os policiais são limites da sala, e não entram aqui.
 */
export const CityRulesSchema = z.strictObject({
  maxRounds: z.int().positive().optional(),
  revealRounds: z.array(z.int().positive()).optional(),
  detectiveTickets: ticketCounts.optional(),
  fugitiveTickets: ticketCounts.optional(),
  /** `'one-per-detective'`: um bilhete preto por detetive (o padrão das regras base). */
  blackTickets: z.union([z.literal('one-per-detective'), count]).optional(),
  doubleMoves: count.optional(),
})

export const TransportSchema = z.strictObject({
  id: slug,
  label: z.string().min(1),
  /** O bilhete do jogo que este transporte consome (um VLT pode consumir bilhete de ônibus). */
  ticket: z.enum(TICKET_TYPES),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'use o formato #RRGGBB'),
  /** Só o fugitivo, com bilhete preto, pode usar (ex.: a barca). */
  specialOnly: z.boolean(),
  pattern: z.enum(LINE_PATTERNS).optional(),
  icon: z.string().min(1).optional(),
})

export const StationSchema = z.strictObject({
  id: stationRef,
  /** Coordenadas em pixels da imagem de fundo original. */
  x: z.number(),
  y: z.number(),
  label: z.string().min(1).optional(),
})

/** Conexão não direcionada: aparece uma vez só no arquivo. */
export const ConnectionSchema = z.strictObject({
  a: stationRef,
  b: stationRef,
  transport: z.string().min(1),
})

export const MapFileSchema = z.strictObject({
  id: slug,
  name: z.string().min(1),
  version: z.int().positive(),
  background: z.strictObject({
    file: fileName,
    width: z.number().positive(),
    height: z.number().positive(),
  }),
  thumbnail: fileName.optional(),
  transports: z.array(TransportSchema).min(1),
  stations: z.array(StationSchema).min(1),
  connections: z.array(ConnectionSchema),
  startStations: z.array(stationRef),
  rules: CityRulesSchema.optional(),
  /** Para quantos detetives o mapa foi pensado: o lobby sugere o mapa, mas não trava a escolha. */
  recommendedDetectives: z.strictObject({ min: z.int(), max: z.int() }).optional(),
  /** Crédito curto dos dados de base, exibido no tabuleiro. */
  attribution: z.string().min(1).optional(),
  /** Multiplica a unidade de desenho das estações e das linhas (padrão 1), para mapas densos. */
  drawingScale: z.number().positive().optional(),
})

export type MapFile = z.infer<typeof MapFileSchema>
export type MapTransport = z.infer<typeof TransportSchema>
export type MapStation = z.infer<typeof StationSchema>
export type MapConnection = z.infer<typeof ConnectionSchema>
export type CityRules = z.infer<typeof CityRulesSchema>
