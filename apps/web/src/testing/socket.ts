type Listener = (...args: unknown[]) => void
type AckCallback = (error: Error | null, response?: unknown) => void

/** Um socket do Socket.IO de mentira: os testes disparam eventos e respondem aos pedidos. */
export class FakeSocket {
  active = true
  connected = false
  readonly emitted: { event: string; payload: unknown; timeoutMs: number }[] = []
  private readonly listeners = new Map<string, Listener[]>()
  private readonly pending: AckCallback[] = []

  on(event: string, listener: Listener): this {
    this.listeners.set(event, [...(this.listeners.get(event) ?? []), listener])
    return this
  }

  timeout(timeoutMs: number) {
    return {
      emit: (event: string, payload: unknown, ack: AckCallback) => {
        this.emitted.push({ event, payload, timeoutMs })
        this.pending.push(ack)
      },
    }
  }

  connect(): this {
    this.active = true
    return this
  }

  disconnect(): this {
    this.active = false
    this.connected = false
    return this
  }

  /** O servidor (ou o próprio Socket.IO) dispara um evento. */
  fire(event: string, ...args: unknown[]): void {
    if (event === 'connect') this.connected = true
    for (const listener of this.listeners.get(event) ?? []) listener(...args)
  }

  /** Responde ao pedido mais antigo ainda sem resposta. */
  reply(response: unknown): void {
    this.pending.shift()?.(null, response)
  }

  /** O pedido mais antigo estoura o prazo. */
  expire(): void {
    this.pending.shift()?.(new Error('operation has timed out'))
  }
}
