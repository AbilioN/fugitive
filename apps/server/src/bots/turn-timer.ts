import type { Application, EventPublisher, Notification } from '@foragido/application'
import type { Timers } from './timers'

export interface TurnTimerOptions {
  readonly log: { error(context: object, message: string): void }
  readonly timers: Timers
}

export interface TurnTimer extends EventPublisher {
  attach(application: Pick<Application, 'turnDeadline' | 'expireTurn'>): void
  /** Cancela os prazos agendados. Depois disso, nada mais é agendado. */
  close(): void
}

/**
 * Encerra as vezes que passam do tempo (ADR-0009). Decora o publisher: repassa cada notificação
 * e, a cada mudança da partida, troca o prazo da sala pelo novo (`turnDeadline`). Quando o prazo
 * vence, pede o `expireTurn`, que só joga se a partida ainda estiver na mesma versão. Se a vez
 * não foi encerrada, consulta o prazo de novo.
 */
export function turnTimer(inner: EventPublisher, { log, timers }: TurnTimerOptions): TurnTimer {
  let application: Pick<Application, 'turnDeadline' | 'expireTurn'> | undefined
  let closed = false
  const pending = new Map<string, unknown>()
  /** Quantas vezes cada sala foi reagendada: uma consulta antiga que chega tarde é ignorada. */
  const generations = new Map<string, number>()

  function cancel(roomCode: string): void {
    if (pending.has(roomCode)) timers.clearTimeout(pending.get(roomCode))
    pending.delete(roomCode)
  }

  function failed(roomCode: string) {
    return (error: unknown) => {
      log.error({ err: error, roomCode }, 'falha no tempo da vez')
    }
  }

  function expire(roomCode: string, version: number): void {
    application?.expireTurn(roomCode, version).then((result) => {
      if (!result.ok) log.error({ roomCode, error: result.error }, 'lance automático recusado')
      // Um lance publica outra mudança, que já reagenda; sem lance, o prazo é consultado de novo.
      else if (!result.value) reschedule(roomCode)
    }, failed(roomCode))
  }

  function reschedule(roomCode: string): void {
    if (closed || !application) return
    cancel(roomCode)
    const generation = (generations.get(roomCode) ?? 0) + 1
    generations.set(roomCode, generation)
    application.turnDeadline(roomCode).then((deadline) => {
      if (closed || generations.get(roomCode) !== generation) return
      if (!deadline) {
        generations.delete(roomCode)
        return
      }
      const handle = timers.setTimeout(() => {
        pending.delete(roomCode)
        expire(roomCode, deadline.version)
      }, deadline.leftMs)
      pending.set(roomCode, handle)
    }, failed(roomCode))
  }

  return {
    attach(app) {
      application = app
    },
    publish(notification: Notification) {
      inner.publish(notification)
      if (notification.type === 'GameChanged') reschedule(notification.roomCode)
    },
    close() {
      closed = true
      for (const handle of pending.values()) timers.clearTimeout(handle)
      pending.clear()
    },
  }
}
