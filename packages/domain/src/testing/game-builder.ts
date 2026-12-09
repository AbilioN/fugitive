import type { StartingDetective } from '../game/commands'
import { evolve, initialState } from '../game/evolve'
import type { ActiveGame, Turn } from '../game/state'
import { BASE_RULES, type GameRules } from '../rules/game-rules'
import { stationId } from '../shared/station-id'
import type { TicketType } from '../tickets/ticket'
import { createWallet } from '../tickets/ticket-wallet'

type Tickets = Partial<Record<TicketType, number>>

/**
 * Monta uma partida em andamento para testes, sem passar pelas validações do `StartGame`:
 * `aGame().withFugitiveAt(5).withDetectivesAt(1, 9).withFugitiveTickets({ taxi: 1 }).build()`.
 *
 * - Detetives ganham ids `d1`, `d2`… e policiais `p1`, `p2`…, na ordem de jogo em que são adicionados.
 * - `withFugitiveTickets` / `withDetectiveTickets` definem a carteira **exata** (tipos omitidos = 0).
 * - Por padrão: regras base, rodada 1, vez do fugitivo e diário vazio.
 */
export function aGame(): GameBuilder {
  return new GameBuilder()
}

export class GameBuilder {
  private rules: GameRules = BASE_RULES
  private fugitiveStation = 1
  private readonly pieces: StartingDetective[] = []
  private fugitiveTickets: Tickets | undefined
  private readonly detectiveTickets = new Map<string, Tickets>()
  private doubleMoves: number | undefined
  private round: number | undefined
  private turn: Turn | undefined

  withRules(changes: Partial<GameRules>): this {
    this.rules = { ...this.rules, ...changes }
    return this
  }

  withFugitiveAt(station: number): this {
    this.fugitiveStation = station
    return this
  }

  withDetectivesAt(...stations: number[]): this {
    return this.add('detective', 'd', stations)
  }

  withPoliceAt(...stations: number[]): this {
    return this.add('police', 'p', stations)
  }

  withFugitiveTickets(tickets: Tickets): this {
    this.fugitiveTickets = tickets
    return this
  }

  withDetectiveTickets(id: string, tickets: Tickets): this {
    this.detectiveTickets.set(id, tickets)
    return this
  }

  withDoubleMoves(count: number): this {
    this.doubleMoves = count
    return this
  }

  atRound(round: number): this {
    this.round = round
    return this
  }

  /** Coloca a vez na fase dos detetives, no detetive de posição `index` (0 = primeiro). */
  onDetectivesTurn(index = 0): this {
    this.turn = { actor: 'detectives', index, moved: 0 }
    return this
  }

  build(): ActiveGame {
    const state = evolve(initialState, {
      type: 'GameStarted',
      mapId: 'grafo-de-teste',
      rules: this.rules,
      fugitiveStation: stationId(this.fugitiveStation),
      detectives: this.pieces,
    })
    if (state.status !== 'in-progress') throw new Error('builder: a partida não começou')
    return {
      ...state,
      fugitive: {
        ...state.fugitive,
        wallet: this.fugitiveTickets ? createWallet(this.fugitiveTickets) : state.fugitive.wallet,
        doubleMoves: this.doubleMoves ?? state.fugitive.doubleMoves,
      },
      detectives: state.detectives.map((detective) => {
        const tickets = this.detectiveTickets.get(detective.id)
        return tickets ? { ...detective, wallet: createWallet(tickets) } : detective
      }),
      round: this.round ?? state.round,
      turn: this.turn ?? state.turn,
    }
  }

  private add(kind: StartingDetective['kind'], prefix: string, stations: number[]): this {
    const already = this.pieces.filter((piece) => piece.kind === kind).length
    stations.forEach((station, i) => {
      this.pieces.push({
        id: `${prefix}${String(already + i + 1)}`,
        kind,
        station: stationId(station),
      })
    })
    return this
  }
}
