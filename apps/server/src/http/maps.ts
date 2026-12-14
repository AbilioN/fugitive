import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import type { ErrorResponse, MapSummary } from '@foragido/contracts'
import type { FileMapCatalog } from '@foragido/map-tools/node'
import type { FastifyInstance } from 'fastify'

const IMAGE_TYPES: Readonly<Record<string, string>> = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
}

const notFound: ErrorResponse = { error: { code: 'map-not-found' } }

/** As cidades do catálogo, para o lobby escolher e o cliente desenhar o tabuleiro (ADR-0004). */
export function registerMapRoutes(app: FastifyInstance, files: FileMapCatalog): void {
  app.get('/maps', async (): Promise<MapSummary[]> => files.list())

  app.get<{ Params: { id: string } }>('/maps/:id', async (request, reply) => {
    const loaded = await files.load(request.params.id)
    if (!loaded.ok) return reply.code(404).send(notFound)
    return loaded.value.map
  })

  app.get<{ Params: { id: string } }>('/maps/:id/background', async (request, reply) => {
    const loaded = await files.load(request.params.id)
    if (!loaded.ok) return reply.code(404).send(notFound)
    const { backgroundPath } = loaded.value
    const type = IMAGE_TYPES[extname(backgroundPath).toLowerCase()] ?? 'application/octet-stream'
    return reply.type(type).send(await readFile(backgroundPath))
  })
}
