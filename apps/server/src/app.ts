import type { HealthResponse } from '@foragido/contracts'
import Fastify, { type FastifyInstance } from 'fastify'

export interface AppOptions {
  logger?: boolean
}

/** Monta a aplicação sem abrir porta, para que os testes usem `app.inject()`. */
export function buildApp({ logger = false }: AppOptions = {}): FastifyInstance {
  const app = Fastify({ logger })

  app.get('/health', (): HealthResponse => ({ status: 'ok' }))

  return app
}
