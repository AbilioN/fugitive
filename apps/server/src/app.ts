import {
  createApplication,
  type Application,
  type Clock,
  type IdGenerator,
  type RandomSource,
} from '@foragido/application'
import type { ErrorResponse, HealthResponse } from '@foragido/contracts'
import { createFileMapCatalog, REPO_MAPS_DIR } from '@foragido/map-tools/node'
import Fastify, { type FastifyError, type FastifyInstance } from 'fastify'
import {
  inMemoryGameRepository,
  inMemoryRoomRepository,
  inMemorySessionStore,
} from './adapters/in-memory'
import { fileMapCatalog } from './adapters/map-catalog'
import { botRunner } from './bots/bot-runner'
import { systemTimers, type Timers } from './bots/timers'
import { turnTimer } from './bots/turn-timer'
import { cryptoIds, cryptoRandom, systemClock } from './adapters/system'
import { registerMapRoutes } from './http/maps'
import { registerRoomRoutes } from './http/rooms'
import { realtimeHub } from './realtime/hub'
import { attachRealtime } from './realtime/socket-server'

export interface AppConfig {
  readonly logger?: boolean
  /** A pasta das cidades. Por padrão, a `maps/` do repositório. */
  readonly mapsDir?: string
  /** Relógio, aleatoriedade e ids injetáveis, para testes determinísticos. */
  readonly clock?: Clock
  readonly random?: RandomSource
  readonly ids?: IdGenerator
  /** De quanto em quanto tempo remover as salas ociosas (ms). 0 desliga. Padrão: 1 minuto. */
  readonly sweepIntervalMs?: number
  /** Quanto os bots esperam antes de cada lance (ms). Padrão: 1 segundo. */
  readonly botDelayMs?: number
  /** Os timers do fim de cada vez (ADR-0009). Padrão: os do Node. */
  readonly timers?: Timers
}

const DEFAULT_SWEEP_INTERVAL_MS = 60_000
const DEFAULT_BOT_DELAY_MS = 1_000

/**
 * Monta o servidor sem abrir porta: HTTP (Fastify) e tempo real (Socket.IO), sobre a aplicação
 * com os adapters em memória. Os testes usam `app.inject()` ou `listen({ port: 0 })`.
 */
export function buildApp(config: AppConfig = {}): FastifyInstance {
  const app = Fastify({ logger: config.logger ?? false })
  const mapFiles = createFileMapCatalog(config.mapsDir ?? REPO_MAPS_DIR)
  const hub = realtimeHub(app.log)
  const timers = config.timers ?? systemTimers
  const bots = botRunner(hub, { delayMs: config.botDelayMs ?? DEFAULT_BOT_DELAY_MS, log: app.log })
  const turns = turnTimer(bots, { log: app.log, timers })
  const application = createApplication({
    rooms: inMemoryRoomRepository(),
    games: inMemoryGameRepository(),
    sessions: inMemorySessionStore(),
    maps: fileMapCatalog(mapFiles),
    clock: config.clock ?? systemClock(),
    random: config.random ?? cryptoRandom(),
    ids: config.ids ?? cryptoIds(),
    publisher: turns,
  })
  bots.attach(application)
  turns.attach(application)
  app.addHook('onClose', (_instance, done) => {
    bots.close()
    turns.close()
    done()
  })

  // Erros do próprio Fastify (JSON quebrado etc.) também saem no formato do contrato.
  app.setErrorHandler<FastifyError>((error, request, reply) => {
    const status = error.statusCode ?? 500
    if (status >= 500) request.log.error(error)
    const body: ErrorResponse = { error: { code: status < 500 ? 'bad-request' : 'internal' } }
    return reply.code(status < 500 ? 400 : 500).send(body)
  })

  app.get('/health', (): HealthResponse => ({ status: 'ok' }))
  registerMapRoutes(app, mapFiles)
  registerRoomRoutes(app, application)
  attachRealtime(app, application, hub)
  scheduleSweep(app, application, config.sweepIntervalMs ?? DEFAULT_SWEEP_INTERVAL_MS)

  return app
}

/** Remove periodicamente as salas ociosas (ADR-0006), para a memória não crescer sem limite. */
function scheduleSweep(app: FastifyInstance, application: Application, intervalMs: number): void {
  if (intervalMs <= 0) return
  const timer = setInterval(() => {
    application.expireIdleRooms().then(
      (removed) => {
        if (removed.length > 0) app.log.info({ removed }, 'salas ociosas removidas')
      },
      (error: unknown) => {
        app.log.error({ err: error }, 'falha ao remover salas ociosas')
      },
    )
  }, intervalMs)
  timer.unref()
  app.addHook('onClose', (_instance, done) => {
    clearInterval(timer)
    done()
  })
}
