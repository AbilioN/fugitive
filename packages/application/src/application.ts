import { keyedLock } from './support/keyed-lock'
import type { Dependencies } from './use-cases/context'
import { expiryUseCases } from './use-cases/expiry'
import { gameUseCases } from './use-cases/games'
import { roomUseCases } from './use-cases/rooms'

export type { Dependencies } from './use-cases/context'
export { ROOM_IDLE_TIMEOUT_MS } from './use-cases/expiry'

/** Os casos de uso do servidor (ADR-0006), montados sobre os ports. */
export type Application = ReturnType<typeof createApplication>

export function createApplication(deps: Dependencies) {
  const ctx = { ...deps, lock: keyedLock() }
  return {
    ...roomUseCases(ctx),
    ...gameUseCases(ctx),
    ...expiryUseCases(ctx),
  }
}
