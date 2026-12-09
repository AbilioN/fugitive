import { describe, expect, it } from 'vitest'
import { err, ok } from './result'

describe('Result', () => {
  it('ok carrega o valor de sucesso', () => {
    expect(ok(42)).toEqual({ ok: true, value: 42 })
  })

  it('err carrega o erro de domínio', () => {
    expect(err({ type: 'Falhou' })).toEqual({ ok: false, error: { type: 'Falhou' } })
  })
})
