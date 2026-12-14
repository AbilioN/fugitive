import type { Application, EventPublisher, Notification } from '@foragido/application'

export interface BotRunnerOptions {
  /** Quanto esperar antes de cada lance de bot (ms), para as pessoas acompanharem. */
  readonly delayMs: number
  readonly log: { error(context: object, message: string): void }
}

export interface BotRunner extends EventPublisher {
  attach(application: Pick<Application, 'playBots'>): void
  /** Cancela os lances agendados. Depois disso, nada mais é agendado. */
  close(): void
}

/**
 * Joga a vez dos bots do servidor (ADR-0008). Decora o publisher: repassa cada notificação e, a
 * cada mudança da partida, agenda o `playBots` da sala depois do atraso. O lance do bot publica
 * outra mudança, e a cadeia segue enquanto a vez for de bot. Uma sala tem no máximo um
 * agendamento pendente.
 */
export function botRunner(inner: EventPublisher, { delayMs, log }: BotRunnerOptions): BotRunner {
  let application: Pick<Application, 'playBots'> | undefined
  let closed = false
  const pending = new Map<string, NodeJS.Timeout>()

  function schedule(roomCode: string): void {
    if (closed || pending.has(roomCode)) return
    const timer = setTimeout(() => {
      // Sai da fila antes do lance: a mudança que o lance publica já agenda o próximo.
      pending.delete(roomCode)
      application?.playBots(roomCode).then(
        (result) => {
          if (!result.ok) log.error({ roomCode, error: result.error }, 'lance de bot recusado')
        },
        (error: unknown) => {
          log.error({ err: error, roomCode }, 'falha ao jogar a vez de um bot')
        },
      )
    }, delayMs)
    pending.set(roomCode, timer)
  }

  return {
    attach(app) {
      application = app
    },
    publish(notification: Notification) {
      inner.publish(notification)
      if (notification.type === 'GameChanged') schedule(notification.roomCode)
    },
    close() {
      closed = true
      for (const timer of pending.values()) clearTimeout(timer)
      pending.clear()
    },
  }
}
