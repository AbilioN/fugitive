// Ports da camada de aplicação (ADR-0001): o servidor implementa cada um como adapter.
// Os repositórios são assíncronos para que o PostgreSQL entre depois sem mudar os casos de uso.
import type { CityGraph, GameEvent, Result, Room } from '@foragido/domain'

export type { RandomSource } from '@foragido/domain'

/** Uma sala guardada e desde quando ela está sem nenhuma conexão. */
export interface RoomRecord {
  readonly room: Room
  /** Instante (ms) em que a última conexão caiu, ou `null` se há alguém conectado. */
  readonly idleSince: number | null
  /** Instante (ms) em que a vez atual da partida começou, ou `null` fora da partida (ADR-0009). */
  readonly turnStartedAt: number | null
}

export interface RoomRepository {
  get(code: string): Promise<RoomRecord | undefined>
  save(record: RoomRecord): Promise<void>
  delete(code: string): Promise<void>
  /** Códigos das salas sem conexão desde `cutoff` ou antes. */
  listIdle(cutoff: number): Promise<string[]>
}

export interface ConcurrencyConflict {
  readonly type: 'ConcurrencyConflict'
}

/** Partidas guardadas como listas de eventos (ADR-0003). A versão é o número de eventos. */
export interface GameRepository {
  /** Os eventos da partida, ou uma lista vazia se ela não existe. */
  load(gameId: string): Promise<readonly GameEvent[]>
  /**
   * Acrescenta eventos se a partida ainda estiver na versão `expectedVersion` (concorrência
   * otimista). Devolve a nova versão.
   */
  append(
    gameId: string,
    expectedVersion: number,
    events: readonly GameEvent[],
  ): Promise<Result<number, ConcurrencyConflict>>
  delete(gameId: string): Promise<void>
}

/** A quem um token de sessão pertence. */
export interface Session {
  readonly roomCode: string
  readonly playerId: string
}

export interface SessionStore {
  save(token: string, session: Session): Promise<void>
  find(token: string): Promise<Session | undefined>
  /** Apaga as sessões de uma sala removida. */
  deleteRoom(roomCode: string): Promise<void>
}

/** Os grafos das cidades jogáveis. */
export interface MapCatalog {
  /** O grafo da cidade, ou `undefined` se ela não existe ou tem erro. */
  graph(mapId: string): Promise<CityGraph | undefined>
}

export interface Clock {
  /** Instante atual, em milissegundos. */
  now(): number
}

export interface IdGenerator {
  /** Identificador público (jogador, partida). */
  id(): string
  /** Segredo da sessão: quem tem o token age como o jogador. */
  token(): string
}

/** O que mudou numa sala. Não carrega dados: cada conexão busca a própria projeção. */
export type Notification =
  | { readonly type: 'RoomChanged'; readonly roomCode: string }
  /** `from` é a versão da partida antes dos eventos novos. */
  | { readonly type: 'GameChanged'; readonly roomCode: string; readonly from: number }

export interface EventPublisher {
  publish(notification: Notification): void
}
