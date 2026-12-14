import { z } from 'zod'
import {
  BotDifficultySchema,
  CountSchema,
  PieceKindSchema,
  PlayerRoleSchema,
  RoomCodeSchema,
  RoomSettingsSchema,
  StationIdSchema,
  TicketCountsSchema,
  TicketTypeSchema,
} from './common'

// Todos os objetos são estritos (`z.strictObject`): um campo que não está no contrato faz a
// validação falhar. O servidor valida cada mensagem antes de enviá-la, então um segredo novo
// que escape da projeção é barrado aqui (ADR-0005).

const WinnerSchema = z.enum(['fugitive', 'detectives'])
const EndReasonSchema = z.enum([
  'captured',
  'fugitive-trapped',
  'fugitive-escaped',
  'detectives-stuck',
])

const PieceViewSchema = z.strictObject({
  id: z.string(),
  kind: PieceKindSchema,
  station: StationIdSchema,
  /** Policiais têm bilhetes ilimitados. */
  tickets: z.union([TicketCountsSchema, z.literal('unlimited')]),
  controller: z.string(),
})

const LogEntrySchema = z.strictObject({
  round: CountSchema,
  ticket: TicketTypeSchema,
  revealedAt: StationIdSchema.nullable(),
})

const PathStepSchema = z.strictObject({
  round: CountSchema,
  station: StationIdSchema,
})

const TurnSchema = z
  .union([
    z.strictObject({ actor: z.literal('fugitive') }),
    z.strictObject({ actor: z.literal('detective'), pieceId: z.string() }),
  ])
  .nullable()

const GameResultSchema = z.strictObject({ winner: WinnerSchema, reason: EndReasonSchema })

/** A partida inteira, para o replay do fim de jogo (ADR-0009). */
const ReplaySchema = z.strictObject({
  start: z.strictObject({
    fugitive: StationIdSchema,
    pieces: z.array(z.strictObject({ id: z.string(), station: StationIdSchema })),
  }),
  moves: z.array(
    z.strictObject({
      round: CountSchema,
      /** `fugitive` ou o id da peça perseguidora. */
      piece: z.string(),
      from: StationIdSchema,
      to: StationIdSchema,
      ticket: TicketTypeSchema,
    }),
  ),
})

const fugitivePublic = {
  tickets: TicketCountsSchema,
  doubleMoves: CountSchema,
  lastRevealed: StationIdSchema.nullable(),
}

const gameViewBase = {
  gameId: z.string(),
  mapId: z.string(),
  status: z.enum(['in-progress', 'ended']),
  round: CountSchema,
  maxRounds: CountSchema,
  revealRounds: z.array(CountSchema),
  turn: TurnSchema,
  pieces: z.array(PieceViewSchema),
  log: z.array(LogEntrySchema),
  /** Onde o fugitivo pode estar, pelo que é público; `null` com o assistente desligado. */
  possible: z.array(StationIdSchema).nullable(),
  /** Todos os lances, inclusive os do fugitivo; só no fim da partida. */
  replay: ReplaySchema.nullable(),
  /**
   * O tempo da vez (ADR-0009): o total em segundos e quanto falta, relativo ao envio, para o
   * relógio do cliente não importar. `null` sem limite, na vez de um bot e no fim.
   */
  timer: z.strictObject({ seconds: CountSchema, leftMs: CountSchema }).nullable(),
  result: GameResultSchema.nullable(),
  controlledPieces: z.array(z.string()),
}

export const FugitiveViewSchema = z.strictObject({
  ...gameViewBase,
  role: z.literal('fugitive'),
  fugitive: z.strictObject({
    ...fugitivePublic,
    station: StationIdSchema,
    path: z.array(PathStepSchema),
  }),
})

/** A visão dos detetives: sem a estação do fugitivo, e o trajeto só no fim. */
export const DetectiveViewSchema = z
  .strictObject({
    ...gameViewBase,
    role: z.literal('detective'),
    fugitive: z.strictObject({
      ...fugitivePublic,
      path: z.array(PathStepSchema).nullable(),
    }),
  })
  .refine((view) => view.status === 'ended' || view.fugitive.path === null, {
    error: 'O trajeto do fugitivo só pode ir aos detetives no fim da partida.',
    path: ['fugitive', 'path'],
  })
  .refine((view) => view.status === 'ended' || view.replay === null, {
    error: 'O replay só pode ir aos detetives no fim da partida.',
    path: ['replay'],
  })

// Eventos

const RulesSchema = z.strictObject({
  maxRounds: CountSchema,
  revealRounds: z.array(CountSchema),
  detectives: z.strictObject({ min: CountSchema, max: CountSchema }),
  maxPolice: CountSchema,
  detectiveTickets: z.strictObject({ taxi: CountSchema, bus: CountSchema, metro: CountSchema }),
  fugitiveTickets: z.strictObject({ taxi: CountSchema, bus: CountSchema, metro: CountSchema }),
  blackTickets: z.union([z.literal('one-per-detective'), CountSchema]),
  doubleMoves: CountSchema,
})

const startedFields = {
  type: z.literal('GameStarted'),
  mapId: z.string(),
  rules: RulesSchema,
  detectives: z.array(
    z.strictObject({ id: z.string(), kind: PieceKindSchema, station: StationIdSchema }),
  ),
}

const movedFields = {
  type: z.literal('FugitiveMoved'),
  round: CountSchema,
  ticket: TicketTypeSchema,
}

const publicEvents = [
  z.strictObject({
    type: z.literal('FugitiveRevealed'),
    round: CountSchema,
    station: StationIdSchema,
  }),
  z.strictObject({ type: z.literal('DoubleMoveUsed'), round: CountSchema }),
  z.strictObject({
    type: z.literal('DetectiveMoved'),
    detectiveId: z.string(),
    ticket: TicketTypeSchema,
    from: StationIdSchema,
    to: StationIdSchema,
  }),
  z.strictObject({
    type: z.literal('DetectiveSkipped'),
    detectiveId: z.string(),
    round: CountSchema,
  }),
  z.strictObject({ type: z.literal('RoundAdvanced'), round: CountSchema }),
  z.strictObject({ type: z.literal('GameEnded'), winner: WinnerSchema, reason: EndReasonSchema }),
] as const

/** Um evento como os detetives o veem: sem a estação inicial nem o destino do fugitivo. */
export const DetectiveEventSchema = z.discriminatedUnion('type', [
  z.strictObject(startedFields),
  z.strictObject(movedFields),
  ...publicEvents,
])

export const FugitiveEventSchema = z.discriminatedUnion('type', [
  z.strictObject({ ...startedFields, fugitiveStation: StationIdSchema }),
  z.strictObject({ ...movedFields, to: StationIdSchema }),
  ...publicEvents,
])

// Mensagens de estado da partida (`game:state`)

export const FugitiveGameStateSchema = z.strictObject({
  version: CountSchema,
  view: FugitiveViewSchema,
  events: z.array(FugitiveEventSchema),
})

export const DetectiveGameStateSchema = z.strictObject({
  version: CountSchema,
  view: DetectiveViewSchema,
  events: z.array(DetectiveEventSchema),
})

// Sala (`room:state`)

export const RoomViewSchema = z.strictObject({
  code: RoomCodeSchema,
  hostId: z.string(),
  settings: RoomSettingsSchema,
  players: z.array(
    z.strictObject({
      id: z.string(),
      nickname: z.string(),
      role: PlayerRoleSchema.nullable(),
      connected: z.boolean(),
      /** A dificuldade, se for um bot do servidor; `null` para quem joga de verdade. */
      bot: BotDifficultySchema.nullable(),
    }),
  ),
  status: z.enum(['lobby', 'playing', 'finished']),
  assignment: z
    .strictObject({
      fugitive: z.string(),
      pieces: z.array(
        z.strictObject({ pieceId: z.string(), kind: PieceKindSchema, controller: z.string() }),
      ),
    })
    .nullable(),
})

export type FugitiveViewDto = z.infer<typeof FugitiveViewSchema>
export type DetectiveViewDto = z.infer<typeof DetectiveViewSchema>
export type ReplayDto = z.infer<typeof ReplaySchema>
export type FugitiveEventDto = z.infer<typeof FugitiveEventSchema>
export type DetectiveEventDto = z.infer<typeof DetectiveEventSchema>
export type FugitiveGameState = z.infer<typeof FugitiveGameStateSchema>
export type DetectiveGameState = z.infer<typeof DetectiveGameStateSchema>
export type GameState = FugitiveGameState | DetectiveGameState
export type RoomViewDto = z.infer<typeof RoomViewSchema>
