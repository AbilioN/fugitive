import { replay } from '@foragido/domain'
import { moveFugitive, tinyCity } from '@foragido/domain/testing'
import { describe, expect, it } from 'vitest'
import { anApplication, sessionOf, unwrap, type TestApplication } from '../testing/harness'
import { drawValues } from '../testing/random'

const settings = { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 }

/** Ana (anfitriã) controla os dois detetives e Bia é o fugitivo, que começa na estação 1. */
async function playing(t: TestApplication, turnSeconds = 60) {
  const ana = sessionOf(
    unwrap(await t.app.createRoom({ nickname: 'Ana', settings: { ...settings, turnSeconds } })),
  )
  const bia = sessionOf(unwrap(await t.app.joinRoom({ roomCode: ana.roomCode, nickname: 'Bia' })))
  unwrap(await t.app.chooseRole(ana, 'detective'))
  unwrap(await t.app.chooseRole(bia, 'fugitive'))
  t.random.push(...drawValues(tinyCity().startStations, [1, 9, 12]))
  unwrap(await t.app.startGame(ana))
  t.publisher.notifications.length = 0
  return { ana, bia, code: ana.roomCode }
}

async function eventsOf(t: TestApplication, code: string) {
  const gameId = (await t.rooms.get(code))?.room.gameId ?? ''
  return t.games.load(gameId)
}

describe('Tempo da vez', () => {
  it('a visão traz o tempo da vez: o total e quanto ainda falta', async () => {
    const t = anApplication()
    const { ana, bia } = await playing(t)

    expect(unwrap(await t.app.gameUpdate(ana)).view.timer).toEqual({
      seconds: 60,
      leftMs: 60_000,
    })
    t.clock.advance(15_000)
    expect(unwrap(await t.app.gameUpdate(bia)).view.timer).toEqual({
      seconds: 60,
      leftMs: 45_000,
    })
    t.clock.advance(90_000)
    expect(unwrap(await t.app.gameUpdate(bia)).view.timer?.leftMs).toBe(0)
  })

  it('cada lance começa uma vez nova, com o tempo inteiro', async () => {
    const t = anApplication()
    const { ana, bia } = await playing(t)
    t.clock.advance(20_000)

    unwrap(await t.app.play(bia, moveFugitive(2, 'taxi')))

    expect(unwrap(await t.app.gameUpdate(ana)).view.timer?.leftMs).toBe(60_000)
  })

  it('sem limite de tempo, a visão não traz o tempo e não há prazo', async () => {
    const t = anApplication()
    const { ana, code } = await playing(t, 0)

    expect(unwrap(await t.app.gameUpdate(ana)).view.timer).toBeNull()
    expect(await t.app.turnDeadline(code)).toBeNull()
  })

  it('o prazo da vez diz a versão da partida e quanto falta', async () => {
    const t = anApplication()
    const { code } = await playing(t)
    t.clock.advance(10_000)

    expect(await t.app.turnDeadline(code)).toEqual({ version: 1, leftMs: 50_000 })
  })
})

describe('Tempo esgotado', () => {
  it('com o prazo vencido, o servidor joga um lance seguro pelo fugitivo e avisa a sala', async () => {
    const t = anApplication()
    const { code } = await playing(t)
    t.clock.advance(60_000)

    expect(await t.app.expireTurn(code, 1)).toEqual({ ok: true, value: true })

    const events = await eventsOf(t, code)
    const moved = events.find((event) => event.type === 'FugitiveMoved')
    expect(moved?.type === 'FugitiveMoved' && moved.ticket).not.toBe('black')
    expect(events.some((event) => event.type === 'DoubleMoveUsed')).toBe(false)
    expect(t.publisher.notifications).toEqual([{ type: 'GameChanged', roomCode: code, from: 1 }])
  })

  it('no tempo de um detetive, o servidor joga a peça da vez', async () => {
    const t = anApplication()
    const { bia, code } = await playing(t)
    unwrap(await t.app.play(bia, moveFugitive(2, 'taxi')))
    const version = (await eventsOf(t, code)).length
    t.clock.advance(60_000)

    expect(await t.app.expireTurn(code, version)).toEqual({ ok: true, value: true })
    expect((await eventsOf(t, code)).at(-1)).toMatchObject({
      type: 'DetectiveMoved',
      detectiveId: 'detective-1',
    })
  })

  it('antes do prazo, nada acontece', async () => {
    const t = anApplication()
    const { code } = await playing(t)
    t.clock.advance(59_999)

    expect(await t.app.expireTurn(code, 1)).toEqual({ ok: true, value: false })
    expect(await eventsOf(t, code)).toHaveLength(1)
  })

  it('se alguém jogou antes, o prazo antigo não vale mais', async () => {
    const t = anApplication()
    const { bia, code } = await playing(t)
    t.clock.advance(59_000)
    unwrap(await t.app.play(bia, moveFugitive(2, 'taxi')))
    t.clock.advance(5_000)

    expect(await t.app.expireTurn(code, 1)).toEqual({ ok: true, value: false })
    expect(replay(await eventsOf(t, code))).toMatchObject({
      turn: { actor: 'detectives', index: 0 },
    })
  })

  it('na vez de um bot, o tempo não corre: quem joga é o bot', async () => {
    const t = anApplication()
    const ana = sessionOf(unwrap(await t.app.createRoom({ nickname: 'Ana', settings })))
    unwrap(await t.app.chooseRole(ana, 'detective'))
    unwrap(await t.app.addBot(ana, { role: 'fugitive', difficulty: 'hard' }))
    t.random.push(...drawValues(tinyCity().startStations, [1, 9, 12]))
    unwrap(await t.app.startGame(ana))
    t.clock.advance(60_000)

    expect(unwrap(await t.app.gameUpdate(ana)).view.timer).toBeNull()
    expect(await t.app.turnDeadline(ana.roomCode)).toBeNull()
    expect(await t.app.expireTurn(ana.roomCode, 1)).toEqual({ ok: true, value: false })
  })

  it('sem partida, não há prazo nem lance automático', async () => {
    const t = anApplication()
    const ana = sessionOf(unwrap(await t.app.createRoom({ nickname: 'Ana', settings })))

    expect(await t.app.turnDeadline(ana.roomCode)).toBeNull()
    expect(await t.app.turnDeadline('ZZZZZZ')).toBeNull()
    expect(await t.app.expireTurn(ana.roomCode, 1)).toEqual({ ok: true, value: false })
  })
})
