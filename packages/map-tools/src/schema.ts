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
})

export type MapFile = z.infer<typeof MapFileSchema>
export type MapTransport = z.infer<typeof TransportSchema>
export type MapStation = z.infer<typeof StationSchema>
export type MapConnection = z.infer<typeof ConnectionSchema>
