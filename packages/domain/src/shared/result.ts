/** Sucesso de uma operação de domínio. */
export interface Ok<T> {
  readonly ok: true
  readonly value: T
}

/** Falha esperada de uma operação de domínio (nunca uma exceção). */
export interface Err<E> {
  readonly ok: false
  readonly error: E
}

export type Result<T, E> = Ok<T> | Err<E>

export const ok = <T>(value: T): Ok<T> => ({ ok: true, value })

export const err = <E>(error: E): Err<E> => ({ ok: false, error })
