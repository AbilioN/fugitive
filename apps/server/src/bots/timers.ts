/**
 * Os agendamentos do servidor (os lances dos bots e o fim de cada vez), injetáveis para os testes
 * de tempo real controlarem o tempo (ADR-0009).
 */
export interface Timers {
  setTimeout(callback: () => void, ms: number): unknown
  clearTimeout(handle: unknown): void
}

/** Os timers de verdade do Node. Cada chamada usa o `setTimeout` global da hora. */
export const systemTimers: Timers = {
  setTimeout: (callback, ms) => setTimeout(callback, ms),
  clearTimeout: (handle) => {
    clearTimeout(handle as ReturnType<typeof setTimeout>)
  },
}
