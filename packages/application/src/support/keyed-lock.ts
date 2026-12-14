/** Serializa tarefas assíncronas por chave: uma de cada vez por sala, num processo só (ADR-0006). */
export interface KeyedLock {
  run<T>(key: string, task: () => Promise<T>): Promise<T>
}

export function keyedLock(): KeyedLock {
  /** O fim da última tarefa de cada chave. Nunca rejeita, para não travar a fila. */
  const tails = new Map<string, Promise<void>>()
  return {
    run<T>(key: string, task: () => Promise<T>): Promise<T> {
      const result = (tails.get(key) ?? Promise.resolve()).then(task)
      const tail = result.then(
        () => undefined,
        () => undefined,
      )
      tails.set(key, tail)
      void tail.then(() => {
        if (tails.get(key) === tail) tails.delete(key)
      })
      return result
    },
  }
}
