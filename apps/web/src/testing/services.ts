import type { JoinedResponse, MapSummary } from '@foragido/contracts'
import { err, ok, type Result } from '@foragido/domain'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { vi } from 'vitest'
import { createApp } from 'vue'
import type { ClientError, HttpApi } from '../api/http'
import type { ConnectionHandlers, GameConnection, RequestEvent } from '../api/realtime'
import { createSeats } from '../session/seats'
import { SERVICES, type ClientServices } from '../services'
import { tinyCityLoaded } from './maps'
import { memoryStorage } from './storage'

export const MAPS: MapSummary[] = [
  { id: 'tiny-city', name: 'Tiny City', stations: 24, rounds: 24, recommendedDetectives: null },
  {
    id: 'rio-de-janeiro',
    name: 'Rio de Janeiro',
    stations: 72,
    rounds: 22,
    recommendedDetectives: { min: 3, max: 4 },
  },
  {
    id: 'rio-centro-sul',
    name: 'Rio: Centro e Zona Sul',
    stations: 45,
    rounds: 20,
    recommendedDetectives: { min: 2, max: 2 },
  },
]

export const JOINED_ANA: JoinedResponse = { roomCode: 'ABC234', playerId: 'p1', token: 'token-ana' }
export const JOINED_BIA: JoinedResponse = { roomCode: 'ABC234', playerId: 'p2', token: 'token-bia' }

/** Uma API HTTP de mentira: responde com sucesso, a não ser que o teste troque a resposta. */
export function fakeApi() {
  return {
    listMaps: vi.fn<HttpApi['listMaps']>(() => Promise.resolve(ok(MAPS))),
    loadCity: vi.fn<HttpApi['loadCity']>(() => Promise.resolve(ok(tinyCityLoaded()))),
    createRoom: vi.fn<HttpApi['createRoom']>(() => Promise.resolve(ok(JOINED_ANA))),
    joinRoom: vi.fn<HttpApi['joinRoom']>(() => Promise.resolve(ok(JOINED_BIA))),
  } satisfies HttpApi
}

interface OpenConnection {
  readonly token: string
  readonly handlers: ConnectionHandlers
  readonly requests: { event: RequestEvent; payload: unknown }[]
  closed: boolean
}

/** Conexões de tempo real de mentira: o teste dispara o estado e escolhe a resposta dos pedidos. */
export function fakeRealtime() {
  const opened: OpenConnection[] = []
  const replies: Result<undefined, ClientError>[] = []
  const connect = (token: string, handlers: ConnectionHandlers): GameConnection => {
    const connection: OpenConnection = { token, handlers, requests: [], closed: false }
    opened.push(connection)
    handlers.status('connecting')
    return {
      request: (event, payload) => {
        connection.requests.push({ event, payload })
        return Promise.resolve(replies.shift() ?? ok(undefined))
      },
      close: () => {
        connection.closed = true
      },
    }
  }
  return {
    connect,
    opened,
    /** A conexão aberta por último. */
    get last(): OpenConnection {
      const connection = opened.at(-1)
      if (!connection) throw new Error('nenhuma conexão aberta')
      return connection
    },
    /** O próximo pedido é recusado com este erro. */
    refuseNext(error: ClientError) {
      replies.push(err(error))
    },
  }
}

/** Monta um app com Pinia e os serviços falsos, para usar a store fora de um componente. */
export function installServices(overrides: Partial<ClientServices> = {}) {
  const api = fakeApi()
  const realtime = fakeRealtime()
  const tab = memoryStorage()
  const browser = memoryStorage()
  const services: ClientServices = {
    api,
    connect: realtime.connect,
    seats: createSeats(tab, browser),
    ...overrides,
  }
  const app = createApp({})
  const pinia: Pinia = createPinia()
  app.provide(SERVICES, services)
  app.use(pinia)
  setActivePinia(pinia)
  return { app, pinia, api, realtime, services, tab, browser }
}
