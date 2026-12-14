import type { Notification } from '@foragido/application'
import { recordingPublisher } from '@foragido/application/testing'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { botRunner } from './bot-runner'

const log = { error: vi.fn() }
const changed = (roomCode: string): Notification => ({ type: 'GameChanged', roomCode, from: 0 })

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
  log.error.mockReset()
})

/** Um runner sobre um publisher que grava, e um `playBots` que só conta as chamadas. */
function aRunner(delayMs = 1_000) {
  const inner = recordingPublisher()
  const played: string[] = []
  const runner = botRunner(inner, { delayMs, log })
  runner.attach({
    playBots: (roomCode: string) => {
      played.push(roomCode)
      return Promise.resolve({ ok: true as const, value: false })
    },
  })
  return { inner, runner, played }
}

describe('Bot runner', () => {
  it('repassa toda notificação ao publisher de dentro', () => {
    const { inner, runner } = aRunner()
    const room: Notification = { type: 'RoomChanged', roomCode: 'ABC234' }

    runner.publish(room)
    runner.publish(changed('ABC234'))

    expect(inner.notifications).toEqual([room, changed('ABC234')])
  })

  it('a cada mudança da partida, chama a vez dos bots depois do atraso', async () => {
    const { runner, played } = aRunner()

    runner.publish(changed('ABC234'))
    await vi.advanceTimersByTimeAsync(999)
    expect(played).toEqual([])
    await vi.advanceTimersByTimeAsync(1)
    expect(played).toEqual(['ABC234'])
  })

  it('agenda uma vez só por sala enquanto espera', async () => {
    const { runner, played } = aRunner()

    runner.publish(changed('ABC234'))
    runner.publish(changed('ABC234'))
    runner.publish(changed('XYZ567'))
    await vi.advanceTimersByTimeAsync(1_000)

    expect(played).toEqual(['ABC234', 'XYZ567'])
  })

  it('mudanças de sala não chamam os bots', async () => {
    const { runner, played } = aRunner()

    runner.publish({ type: 'RoomChanged', roomCode: 'ABC234' })
    await vi.advanceTimersByTimeAsync(5_000)

    expect(played).toEqual([])
  })

  it('ao fechar, cancela o que estava agendado', async () => {
    const { runner, played } = aRunner()

    runner.publish(changed('ABC234'))
    runner.close()
    runner.publish(changed('XYZ567'))
    await vi.advanceTimersByTimeAsync(5_000)

    expect(played).toEqual([])
  })

  it('uma falha do lance de bot vai para o log, e o runner segue', async () => {
    const inner = recordingPublisher()
    const runner = botRunner(inner, { delayMs: 0, log })
    runner.attach({ playBots: () => Promise.reject(new Error('quebrou')) })

    runner.publish(changed('ABC234'))
    await vi.advanceTimersByTimeAsync(0)

    expect(log.error).toHaveBeenCalledOnce()
  })
})
