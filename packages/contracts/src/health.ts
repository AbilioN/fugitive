import { z } from 'zod'

/** Resposta de `GET /health`. */
export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
})

export type HealthResponse = z.infer<typeof HealthResponseSchema>
