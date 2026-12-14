import type { Timers } from '../bots/timers'

/** Timers que só disparam quando o teste manda: para controlar o tempo da vez (ADR-0009). */
export interface ManualTimers extends Timers {
  /** Os atrasos (ms) dos agendamentos pendentes, na ordem em que foram feitos. */
  pending(): number[]
  /** Dispara todos os agendamentos pendentes agora. */
  runAll(): void
}

export function manualTimers(): ManualTimers {
  const scheduled = new Map<number, { callback: () => void; ms: number }>()
  let next = 1
  return {
    setTimeout(callback, ms) {
      const handle = next++
      scheduled.set(handle, { callback, ms })
      return handle
    },
    clearTimeout(handle) {
      if (typeof handle === 'number') scheduled.delete(handle)
    },
    pending: () => [...scheduled.values()].map(({ ms }) => ms),
    runAll() {
      const due = [...scheduled.values()]
      scheduled.clear()
      for (const { callback } of due) callback()
    },
  }
}
