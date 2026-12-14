import { resolve } from 'node:path'
import { buildApp } from './app'

const port = Number(process.env.PORT ?? 4000)
const host = process.env.HOST ?? '127.0.0.1'
// `src/` (tsx em desenvolvimento) e `dist/` (bundle do tsup) ficam no mesmo nível: nos dois
// casos, a pasta `maps/` do repositório está três níveis acima.
const mapsDir = process.env.MAPS_DIR ?? resolve(import.meta.dirname, '../../../maps')

const botDelayMs = process.env.FORAGIDO_BOT_DELAY_MS
const app = buildApp({
  logger: true,
  mapsDir,
  ...(botDelayMs === undefined ? {} : { botDelayMs: Number(botDelayMs) }),
})

try {
  await app.listen({ port, host })
} catch (error) {
  app.log.error(error)
  process.exit(1)
}
