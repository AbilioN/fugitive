import {
  possibleLocations,
  toPublicEvent,
  type ActiveGame,
  type CityGraph,
  type Detective,
  type GameEvent,
  type GameRules,
  type StationId,
  type TicketWallet,
  type TravelLogEntry,
  type Turn,
} from '@foragido/domain'

/**
 * O que os detetives sabem da partida (ADR-0008): tudo o que é público, mais as posições onde o
 * fugitivo pode estar. O tipo não tem a estação do fugitivo, e o bot detetive só recebe isto.
 */
export interface DetectiveKnowledge {
  readonly round: number
  readonly rules: GameRules
  readonly turn: Turn
  /** Detetives e policiais, na ordem de jogo. */
  readonly detectives: readonly Detective[]
  readonly log: readonly TravelLogEntry[]
  readonly lastRevealed: StationId | null
  /** A carteira do fugitivo é pública: é dedutível do diário e dos lances dos detetives. */
  readonly fugitive: { readonly wallet: TicketWallet; readonly doubleMoves: number }
  /** Onde o fugitivo pode estar, calculado só com os eventos públicos. */
  readonly possible: readonly StationId[]
}

/** Monta o conhecimento dos detetives copiando campo a campo, para nenhum segredo passar junto. */
export function detectiveKnowledge(
  graph: CityGraph,
  state: ActiveGame,
  events: readonly GameEvent[],
): DetectiveKnowledge {
  return {
    round: state.round,
    rules: state.rules,
    turn: state.turn,
    detectives: state.detectives.map(({ id, kind, station, wallet }) => ({
      id,
      kind,
      station,
      wallet,
    })),
    log: state.log.map(({ round, ticket, revealedAt }) =>
      revealedAt === undefined ? { round, ticket } : { round, ticket, revealedAt },
    ),
    lastRevealed: state.lastRevealed,
    fugitive: { wallet: state.fugitive.wallet, doubleMoves: state.fugitive.doubleMoves },
    possible: possibleLocations(graph, events.map(toPublicEvent)),
  }
}
