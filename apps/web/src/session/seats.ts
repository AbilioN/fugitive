import { JoinedResponseSchema, NicknameSchema } from '@foragido/contracts'

/** A vaga de um jogador numa sala: a sessão devolvida ao criar a sala ou entrar nela. */
export interface Seat {
  readonly roomCode: string
  readonly playerId: string
  readonly token: string
  readonly nickname: string
}

/**
 * Onde o navegador guarda as vagas (ADR-0007). Cada aba é um jogador (`sessionStorage`), e o
 * navegador lembra a última vaga de cada sala (`localStorage`), para uma aba nova poder retomá-la.
 */
export interface Seats {
  /** A vaga desta aba na sala. */
  current(roomCode: string): Seat | null
  /** A última vaga usada na sala neste navegador, em qualquer aba. */
  last(roomCode: string): Seat | null
  remember(seat: Seat): void
  /** Deixa a vaga para outra aba deste navegador retomar, sem mudar a vaga desta aba. */
  offer(seat: Seat): void
  forget(roomCode: string): void
}

type SeatStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const SeatSchema = JoinedResponseSchema.extend({ nickname: NicknameSchema })

const keyOf = (roomCode: string) => `foragido:seat:${roomCode.toUpperCase()}`

function read(storage: SeatStorage, roomCode: string): Seat | null {
  const raw = storage.getItem(keyOf(roomCode))
  if (raw === null) return null
  try {
    const parsed = SeatSchema.safeParse(JSON.parse(raw) as unknown)
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export function createSeats(tab: SeatStorage, browser: SeatStorage): Seats {
  return {
    current: (roomCode) => read(tab, roomCode),
    last: (roomCode) => read(browser, roomCode),
    remember: (seat) => {
      const value = JSON.stringify(seat)
      tab.setItem(keyOf(seat.roomCode), value)
      browser.setItem(keyOf(seat.roomCode), value)
    },
    offer: (seat) => {
      browser.setItem(keyOf(seat.roomCode), JSON.stringify(seat))
    },
    forget: (roomCode) => {
      tab.removeItem(keyOf(roomCode))
      browser.removeItem(keyOf(roomCode))
    },
  }
}
