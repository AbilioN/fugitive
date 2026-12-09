/** Histórico de estados imutáveis para desfazer/refazer. */
export interface History<T> {
  readonly past: readonly T[]
  readonly present: T
  readonly future: readonly T[]
}

const DEFAULT_LIMIT = 200

export function createHistory<T>(present: T): History<T> {
  return { past: [], present, future: [] }
}

/** Registra um novo estado e descarta o que podia ser refeito. */
export function record<T>(history: History<T>, next: T, limit = DEFAULT_LIMIT): History<T> {
  if (Object.is(next, history.present)) return history
  return { past: [...history.past, history.present].slice(-limit), present: next, future: [] }
}

export function undo<T>(history: History<T>): History<T> {
  const previous = history.past.at(-1)
  if (!canUndo(history) || previous === undefined) return history
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  }
}

export function redo<T>(history: History<T>): History<T> {
  const [next, ...future] = history.future
  if (!canRedo(history) || next === undefined) return history
  return { past: [...history.past, history.present], present: next, future }
}

export const canUndo = <T>(history: History<T>) => history.past.length > 0
export const canRedo = <T>(history: History<T>) => history.future.length > 0
