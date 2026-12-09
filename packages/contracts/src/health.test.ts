import { describe, expect, it } from 'vitest'
import { HealthResponseSchema } from './health'

describe('HealthResponseSchema', () => {
  it('aceita a resposta de um servidor saudável', () => {
    expect(HealthResponseSchema.safeParse({ status: 'ok' }).success).toBe(true)
  })

  it('rejeita qualquer outro status', () => {
    expect(HealthResponseSchema.safeParse({ status: 'down' }).success).toBe(false)
    expect(HealthResponseSchema.safeParse({}).success).toBe(false)
  })
})
