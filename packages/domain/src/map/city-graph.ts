import {
  BASE_RULES,
  validateRules,
  type CityRuleOverrides,
  type GameRules,
  type InvalidRulesError,
} from '../rules/game-rules'
import { err, ok, type Result } from '../shared/result'
import { stationId, type StationId } from '../shared/station-id'
import type { TicketType } from '../tickets/ticket'

/** Um transporte da cidade e o bilhete (fixo do jogo) que ele consome. */
export interface TransportDefinition {
  readonly id: string
  readonly label?: string
  readonly ticket: TicketType
  /** Só o fugitivo, com bilhete preto, pode usar (ex.: a barca). */
  readonly specialOnly: boolean
}

export interface StationDefinition {
  readonly id: number
  readonly x?: number
  readonly y?: number
  readonly label?: string
}

/** Conexão não direcionada entre duas estações. */
export interface ConnectionDefinition {
  readonly a: number
  readonly b: number
  readonly transport: string
}

/** O que o domínio precisa de um mapa. O formato completo do `map.json` fica no map-tools. */
export interface CityGraphDefinition {
  readonly id: string
  readonly transports: readonly TransportDefinition[]
  readonly stations: readonly StationDefinition[]
  readonly connections: readonly ConnectionDefinition[]
  readonly startStations: readonly number[]
  /** As regras próprias da cidade, sobre as regras base (ADR-0010). */
  readonly rules?: CityRuleOverrides
}

/** Uma forma de sair de uma estação: destino, transporte e o bilhete que consome. */
export interface Route {
  readonly to: StationId
  readonly transport: string
  readonly ticket: TicketType
  readonly specialOnly: boolean
}

export type CityGraphError =
  | { readonly type: 'DuplicateStation'; readonly station: number }
  | {
      readonly type: 'UnknownStation'
      readonly station: number
      readonly context: 'connection' | 'startStations'
    }
  | { readonly type: 'UnknownTransport'; readonly transport: string }
  | { readonly type: 'InconsistentSpecialTransport'; readonly transport: string }
  | InvalidRulesError

/** Grafo de estações e conexões tipadas de uma cidade. Imutável. */
export class CityGraph {
  private constructor(
    readonly id: string,
    private readonly routes: ReadonlyMap<StationId, readonly Route[]>,
    readonly startStations: readonly StationId[],
    /** As regras da cidade: as regras base, com as variações do mapa. */
    readonly rules: GameRules,
  ) {}

  static create(definition: CityGraphDefinition): Result<CityGraph, CityGraphError> {
    const routes = new Map<StationId, Route[]>()
    for (const { id } of definition.stations) {
      if (routes.has(stationId(id))) return err({ type: 'DuplicateStation', station: id })
      routes.set(stationId(id), [])
    }

    const transports = new Map<string, TransportDefinition>()
    for (const transport of definition.transports) {
      if (transport.specialOnly !== (transport.ticket === 'black')) {
        return err({ type: 'InconsistentSpecialTransport', transport: transport.id })
      }
      transports.set(transport.id, transport)
    }

    for (const { a, b, transport: transportId } of definition.connections) {
      const transport = transports.get(transportId)
      if (!transport) return err({ type: 'UnknownTransport', transport: transportId })
      const fromA = routes.get(stationId(a))
      const fromB = routes.get(stationId(b))
      if (!fromA) return err({ type: 'UnknownStation', station: a, context: 'connection' })
      if (!fromB) return err({ type: 'UnknownStation', station: b, context: 'connection' })
      const { ticket, specialOnly } = transport
      fromA.push({ to: stationId(b), transport: transportId, ticket, specialOnly })
      fromB.push({ to: stationId(a), transport: transportId, ticket, specialOnly })
    }

    for (const start of definition.startStations) {
      if (!routes.has(stationId(start))) {
        return err({ type: 'UnknownStation', station: start, context: 'startStations' })
      }
    }

    const rules = validateRules({ ...BASE_RULES, ...definition.rules })
    if (!rules.ok) return rules

    return ok(
      new CityGraph(definition.id, routes, definition.startStations.map(stationId), rules.value),
    )
  }

  get stationIds(): readonly StationId[] {
    return [...this.routes.keys()]
  }

  hasStation(station: StationId): boolean {
    return this.routes.has(station)
  }

  routesFrom(station: StationId): readonly Route[] {
    return this.routes.get(station) ?? []
  }
}
