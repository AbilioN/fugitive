import {
  drawValues,
  fixedClock,
  scriptedRandom,
  sequentialIds,
} from '@foragido/application/testing'
import {
  AckSchema,
  DetectiveGameStateSchema,
  RoomViewSchema,
  type MovePayload,
} from '@foragido/contracts'
import { tinyCity } from '@foragido/domain/testing'
import { afterEach, describe, expect, it } from 'vitest'
import { eventually, startServer, type Frame, type TestServer } from '../testing/realtime'

// O teste de vazamento da Fase 3 (ADR-0001 e ADR-0006): a posição oculta do fugitivo nunca pode
// chegar a um detetive. A prova principal é de não interferência: duas partidas idênticas, a não
// ser pelo trajeto secreto do fugitivo, têm de produzir exatamente os mesmos bytes para os
// detetives. Se qualquer coisa derivada do segredo vazar, os dois registros diferem.

const settings = { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 }

const servers: TestServer[] = []
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.close()))
})

const fugitiveMove = (to: number): MovePayload => ({
  type: 'MoveFugitive',
  move: { to, ticket: 'taxi' },
})
const detectiveMove = (detectiveId: string, to: number): MovePayload => ({
  type: 'MoveDetective',
  detectiveId,
  move: { to, ticket: 'taxi' },
})

/** Os lances públicos dos detetives em cada rodada: nunca pisam no trajeto de nenhum dos dois. */
const DETECTIVE_ROUNDS: readonly (readonly [MovePayload, MovePayload])[] = [
  [detectiveMove('detective-1', 14), detectiveMove('detective-2', 17)],
  [detectiveMove('detective-1', 15), detectiveMove('detective-2', 11)],
  [detectiveMove('detective-1', 16), detectiveMove('detective-2', 10)],
  [detectiveMove('detective-1', 22), detectiveMove('detective-2', 4)],
]

/**
 * Joga 4 rodadas e devolve tudo o que a detetive (Ana) recebeu. O fugitivo (Bia) começa na
 * estação 1 e segue `secretPath` de táxi; na rodada 3 ele aparece, na mesma estação nos dois
 * trajetos, e na rodada 4 os dois seguem iguais.
 */
async function playAndRecordDetective(secretPath: readonly number[]): Promise<Frame[]> {
  const random = scriptedRandom()
  // O tempo restante da vez vai na visão. Ele depende do relógio, não do segredo, então as duas
  // partidas usam o mesmo relógio fixo para os bytes poderem ser comparados (ADR-0009).
  const server = await startServer({ random, ids: sequentialIds(), clock: fixedClock(1_000) })
  servers.push(server)

  const host = await server.createRoom('Ana', settings)
  const guest = await server.joinRoom(host.roomCode, 'Bia')
  const ana = await server.connect(host.token)
  await eventually(() => ana.latest('room:state'))
  const bia = await server.connect(guest.token)
  await eventually(() => ana.latest('room:state')?.players[1]?.connected)

  await ana.request('room:choose-role', { role: 'detective' })
  await eventually(() => ana.latest('room:state')?.players[0]?.role === 'detective')
  await bia.request('room:choose-role', { role: 'fugitive' })
  await eventually(() => ana.latest('room:state')?.players[1]?.role === 'fugitive')

  random.push(...drawValues(tinyCity().startStations, [1, 13, 18]))
  expect(await ana.request('room:start', {})).toEqual({ ok: true })
  /** Espera a detetive ver a rodada e a vez indicadas: cada passo da partida tem um par único. */
  const settled = (round: number, turn: string) =>
    eventually(() => {
      const view = ana.latest('game:state')?.view
      const current = view?.turn?.actor === 'detective' ? view.turn.pieceId : view?.turn?.actor
      return view?.round === round && current === turn
    })
  await settled(1, 'fugitive')

  for (const [index, to] of secretPath.entries()) {
    const round = index + 1
    expect(await bia.request('game:move', fugitiveMove(to))).toEqual({ ok: true })
    await settled(round, 'detective-1')
    const [first, second] = DETECTIVE_ROUNDS[index] ?? []
    expect(await ana.request('game:move', first)).toEqual({ ok: true })
    await settled(round, 'detective-2')
    expect(await ana.request('game:move', second)).toEqual({ ok: true })
    await settled(round + 1, 'fugitive')
  }
  return ana.frames
}

describe('Informação oculta: nada do trajeto secreto chega aos detetives', () => {
  it('duas partidas que só diferem no trajeto secreto dão os mesmos bytes aos detetives', async () => {
    const viaTwo = await playAndRecordDetective([2, 3, 9, 3])
    const viaSeven = await playAndRecordDetective([7, 8, 9, 3])

    // Eventos e acks são canais independentes: a ordem entre um e outro depende de timing, mas
    // cada sequência é determinística e tem de ser igual byte a byte.
    const channel = (frames: Frame[], kind: Frame['kind']) =>
      JSON.stringify(frames.filter((frame) => frame.kind === kind))
    expect(viaTwo.filter((frame) => frame.name === 'game:state').length).toBeGreaterThan(10)
    expect(channel(viaSeven, 'event')).toBe(channel(viaTwo, 'event'))
    expect(channel(viaSeven, 'ack')).toBe(channel(viaTwo, 'ack'))
  })

  it('o trajeto de fato foi diferente: o fugitivo de cada partida viu a própria posição', async () => {
    // Sanidade do teste acima: sem isto, ele passaria mesmo se as partidas fossem iguais.
    const random = scriptedRandom()
    const server = await startServer({ random })
    servers.push(server)
    const host = await server.createRoom('Ana', settings)
    const guest = await server.joinRoom(host.roomCode, 'Bia')
    const ana = await server.connect(host.token)
    const bia = await server.connect(guest.token)
    await ana.request('room:choose-role', { role: 'detective' })
    await bia.request('room:choose-role', { role: 'fugitive' })
    random.push(...drawValues(tinyCity().startStations, [1, 13, 18]))
    await ana.request('room:start', {})
    await bia.request('game:move', fugitiveMove(7))

    const state = await eventually(() => {
      const latest = bia.latest('game:state')
      return latest?.version === 2 ? latest : undefined
    })
    expect(state.view.role === 'fugitive' && state.view.fugitive.station).toBe(7)
    const seen = await eventually(() => {
      const latest = ana.latest('game:state')
      return latest?.version === 2 ? latest : undefined
    })
    expect(seen.view.fugitive).not.toHaveProperty('station')
  })

  it('toda mensagem e todo ack que chega a um detetive passa no contrato estrito do detetive', async () => {
    const frames = await playAndRecordDetective([2, 3, 9, 3])

    for (const frame of frames) {
      if (frame.kind === 'ack') expect(AckSchema.safeParse(frame.payload).success).toBe(true)
      else if (frame.name === 'room:state') {
        expect(RoomViewSchema.safeParse(frame.payload).success).toBe(true)
      } else {
        expect(frame.name).toBe('game:state')
        expect(DetectiveGameStateSchema.safeParse(frame.payload).success).toBe(true)
      }
    }
  })
})
