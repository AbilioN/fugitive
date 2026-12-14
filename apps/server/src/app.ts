import type { HealthResponse } from '@foragido/contracts'
import { createFileMapCatalog, REPO_MAPS_DIR } from '@foragido/map-tools/node'
import Fastify, { type FastifyInstance } from 'fastify'
import { registerMapRoutes } from './http/maps'

export interface AppConfig {
  readonly logger?: boolean
  /** A pasta das cidades. Por padrão, a `maps/` do repositório. */
  readonly mapsDir?: string
}

/** Monta a aplicação sem abrir porta, para que os testes usem `app.inject()`. */
export function buildApp({
  logger = false,
  mapsDir = REPO_MAPS_DIR,
}: AppConfig = {}): FastifyInstance {
  const app = Fastify({ logger })
  const mapFiles = createFileMapCatalog(mapsDir)

  app.get('/health', (): HealthResponse => ({ status: 'ok' }))
  registerMapRoutes(app, mapFiles)

  return app
}
