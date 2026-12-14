import {
  ErrorResponseSchema,
  JoinedResponseSchema,
  MapListResponseSchema,
  type CreateRoomRequest,
  type ErrorPayload,
  type JoinedResponse,
  type JoinRoomRequest,
  type MapSummary,
} from '@foragido/contracts'
import { err, ok, type CityGraph, type Result } from '@foragido/domain'
import { loadMap, type MapFile } from '@foragido/map-tools'

/** Um erro do contrato, ou um dos que só o cliente vê: sem conexão ou resposta fora do contrato. */
export type ClientError =
  ErrorPayload | { readonly code: 'network' } | { readonly code: 'bad-response' }

/** Uma cidade pronta para o tabuleiro: o `map.json` validado, o grafo do domínio e o fundo. */
export interface City {
  readonly map: MapFile
  readonly graph: CityGraph
  readonly backgroundUrl: string
}

export type Fetch = (input: string, init?: RequestInit) => Promise<Response>

export interface HttpApi {
  listMaps(): Promise<Result<MapSummary[], ClientError>>
  loadCity(mapId: string): Promise<Result<City, ClientError>>
  createRoom(request: CreateRoomRequest): Promise<Result<JoinedResponse, ClientError>>
  joinRoom(roomCode: string, request: JoinRoomRequest): Promise<Result<JoinedResponse, ClientError>>
}

type Parse<T> = (body: unknown) => Result<T, ClientError>

const badResponse = (): Result<never, ClientError> => err({ code: 'bad-response' })

/** O que o cliente usa de um schema Zod (sem depender do zod diretamente). */
interface Schema<T> {
  safeParse(value: unknown): { success: true; data: T } | { success: false }
}

const withSchema =
  <T>(schema: Schema<T>): Parse<T> =>
  (body) => {
    const parsed = schema.safeParse(body)
    return parsed.success ? ok(parsed.data) : badResponse()
  }

const post = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
})

/** O cliente HTTP do jogo (`docs/protocolo.md`). Toda resposta passa pelo contrato. */
export function createHttpApi(fetchFn: Fetch, base = ''): HttpApi {
  async function request<T>(path: string, init: RequestInit | undefined, parse: Parse<T>) {
    let response: Response
    try {
      response = await fetchFn(`${base}${path}`, init)
    } catch {
      return err<ClientError>({ code: 'network' })
    }
    let body: unknown
    try {
      body = await response.json()
    } catch {
      return badResponse()
    }
    if (response.ok) return parse(body)
    const failure = ErrorResponseSchema.safeParse(body)
    return failure.success ? err<ClientError>(failure.data.error) : badResponse()
  }

  const city =
    (mapId: string): Parse<City> =>
    (body) => {
      const loaded = loadMap(body)
      if (!loaded.ok) return badResponse()
      const { map, graph } = loaded.value
      return ok({ map, graph, backgroundUrl: `${base}/maps/${mapId}/background` })
    }

  return {
    listMaps: () => request('/maps', undefined, withSchema(MapListResponseSchema)),
    loadCity: (mapId) => request(`/maps/${encodeURIComponent(mapId)}`, undefined, city(mapId)),
    createRoom: (body) => request('/rooms', post(body), withSchema(JoinedResponseSchema)),
    joinRoom: (roomCode, body) =>
      request(
        `/rooms/${encodeURIComponent(roomCode.toUpperCase())}/players`,
        post(body),
        withSchema(JoinedResponseSchema),
      ),
  }
}
