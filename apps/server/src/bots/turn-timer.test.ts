import type { Notification, TurnDeadline } from '@foragido/application'
import { recordingPublisher } from '@foragido/application/testing'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { systemTimers } from './timers'
import { turnTimer } from './turn-timer'

const log = { error: vi.fn() }
const changed = (roomCode: string): Notification => ({ type: 'GameChanged', roomCode, from: 0 })

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  log.error.mockReset()
})

/**
 * Um timer sobre um publisher que grava. O prazo de cada sala vem de `deadlines`, e o
 * `expireTurn` só registra as chamadas e devolve `played`.
 */
function aTimer(deadlines: Record<string, TurnDeadline | null>, played = true) {
  const inner = recordingPublisher()
  const expired: [string, number][] = []
  const asked: string[] = []
  const timer = turnTimer(inner, { log, timers: systemTimers })
  timer.attach({
    turnDeadline: (roomCode: string) => {
      asked.push(roomCode)
      return Promise.resolve(deadlines[roomCode] ?? null)
    },
    expireTurn: (roomCode: string, version: number) => {
      expired.push([roomCode, version])
      return Promise.resolve({ ok: true as const, value: played })
    },
  })
  return { inner, timer, expired, asked }
}

describe('Timer da vez', () => {
  it('repassa toda notificação ao publisher de dentro', () => {
    const { inner, timer } = aTimer({})
    const room: Notification = { type: 'RoomChanged', roomCode: 'ABC234' }

    timer.publish(room)
    timer.publish(changed('ABC234'))

    expect(inner.notifications).toEqual([room, changed('ABC234')])
  })

  it('a cada mudança da partida, encerra a vez quando o prazo vence', async () => {
    const { timer, expired } = aTimer({ ABC234: { version: 3, leftMs: 60_000 } })

    timer.publish(changed('ABC234'))
    await vi.advanceTimersByTimeAsync(59_999)
    expect(expired).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(expired).toEqual([['ABC234', 3]])
  })

  it('sem prazo (sem limite, vez de bot ou fim da partida), nada é agendado', async () => {
    const { timer, expired, asked } = aTimer({ ABC234: null })

    timer.publish(changed('ABC234'))
    timer.publish({ type: 'RoomChanged', roomCode: 'ABC234' })
    await vi.advanceTimersByTimeAsync(600_000)

    expect(asked).toEqual(['ABC234'])
    expect(expired).toEqual([])
  })

  it('uma mudança nova troca o prazo antigo', async () => {
    const deadlines: Record<string, TurnDeadline> = { ABC234: { version: 1, leftMs: 30_000 } }
    const { timer, expired } = aTimer(deadlines)
    timer.publish(changed('ABC234'))
    await vi.advanceTimersByTimeAsync(20_000)

    deadlines.ABC234 = { version: 2, leftMs: 30_000 }
    timer.publish(changed('ABC234'))
    await vi.advanceTimersByTimeAsync(29_999)
    expect(expired).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(expired).toEqual([['ABC234', 2]])
  })

  it('se a vez não foi encerrada, consulta o prazo de novo', async () => {
    const deadlines: Record<string, TurnDeadline | null> = {
      ABC234: { version: 1, leftMs: 1_000 },
    }
    const { timer, expired, asked } = aTimer(deadlines, false)

    timer.publish(changed('ABC234'))
    deadlines.ABC234 = { version: 1, leftMs: 500 }
    await vi.advanceTimersByTimeAsync(1_000)
    deadlines.ABC234 = null
    await vi.advanceTimersByTimeAsync(500)

    expect(expired).toEqual([
      ['ABC234', 1],
      ['ABC234', 1],
    ])
    expect(asked).toEqual(['ABC234', 'ABC234', 'ABC234'])
  })

  it('ao fechar, cancela o que estava agendado', async () => {
    const { timer, expired } = aTimer({ ABC234: { version: 1, leftMs: 1_000 } })

    timer.publish(changed('ABC234'))
    await vi.advanceTimersByTimeAsync(0)
    timer.close()
    timer.publish(changed('ABC234'))
    await vi.advanceTimersByTimeAsync(5_000)

    expect(expired).toEqual([])
  })

  it('uma falha do lance automático vai para o log, e o timer segue', async () => {
    const inner = recordingPublisher()
    const timer = turnTimer(inner, { log, timers: systemTimers })
    timer.attach({
      turnDeadline: () => Promise.resolve({ version: 1, leftMs: 0 }),
      expireTurn: () => Promise.reject(new Error('quebrou')),
    })

    timer.publish(changed('ABC234'))
    await vi.advanceTimersByTimeAsync(0)

    expect(log.error).toHaveBeenCalledOnce()
  })
})
