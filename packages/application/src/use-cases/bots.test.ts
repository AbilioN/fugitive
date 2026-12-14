import { replay } from '@foragido/domain'
import { moveFugitive, tinyCity } from '@foragido/domain/testing'
import { describe, expect, it } from 'vitest'
import { ROOM_IDLE_TIMEOUT_MS } from '../application'
import { anApplication, sessionOf, unwrap, type TestApplication } from '../testing/harness'
import { drawValues } from '../testing/random'

const settings = { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 }

async function hostedByAna(t: TestApplication) {
  return sessionOf(unwrap(await t.app.createRoom({ nickname: 'Ana', settings })))
}

/** Ana é detetive e controla as duas peças; o fugitivo é um bot difícil que começa em 1. */
async function againstFugitiveBot(t: TestApplication) {
  const ana = await hostedByAna(t)
  unwrap(await t.app.chooseRole(ana, 'detective'))
  unwrap(await t.app.addBot(ana, { role: 'fugitive', difficulty: 'hard' }))
  t.random.push(...drawValues(tinyCity().startStations, [1, 17, 18]))
  unwrap(await t.app.startGame(ana))
  t.publisher.notifications.length = 0
  const gameId = (await t.rooms.get(ana.roomCode))?.room.gameId ?? ''
  return { ana, gameId }
}

describe('Bots na sala', () => {
  it('o anfitrião adiciona um bot com papel e dificuldade, e a sala é avisada', async () => {
    const t = anApplication()
    const ana = await hostedByAna(t)
    t.publisher.notifications.length = 0

    expect(await t.app.addBot(ana, { role: 'fugitive', difficulty: 'hard' })).toEqual({
      ok: true,
      value: undefined,
    })
    expect(unwrap(await t.app.roomView(ana)).players.at(-1)).toEqual({
      id: 'id-2',
      nickname: 'Bot 1',
      role: 'fugitive',
      connected: false,
      bot: 'hard',
    })
    expect(t.publisher.notifications).toEqual([{ type: 'RoomChanged', roomCode: ana.roomCode }])
  })

  it('o anfitrião tira um bot; as recusas do domínio voltam como erro', async () => {
    const t = anApplication()
    const ana = await hostedByAna(t)
    unwrap(await t.app.addBot(ana, { role: 'detective', difficulty: 'easy' }))
    const bia = sessionOf(unwrap(await t.app.joinRoom({ roomCode: ana.roomCode, nickname: 'Bia' })))

    expect(await t.app.addBot(bia, { role: 'detective', difficulty: 'easy' })).toEqual({
      ok: false,
      error: { type: 'NotHost' },
    })
    expect(await t.app.removeBot(ana, bia.playerId)).toEqual({
      ok: false,
      error: { type: 'NotABot' },
    })
    unwrap(await t.app.removeBot(ana, 'id-2'))
    expect(unwrap(await t.app.roomView(ana)).players.map((player) => player.id)).toEqual([
      ana.playerId,
      bia.playerId,
    ])
  })

  it('bots não seguram a sala viva: sem ninguém conectado, ela expira', async () => {
    const t = anApplication()
    const ana = await hostedByAna(t)
    unwrap(await t.app.addBot(ana, { role: 'fugitive', difficulty: 'hard' }))
    unwrap(await t.app.connect(ana))
    unwrap(await t.app.disconnect(ana))
    t.clock.advance(ROOM_IDLE_TIMEOUT_MS)

    expect(await t.app.expireIdleRooms()).toEqual([ana.roomCode])
  })
})

describe('A vez dos bots', () => {
  it('na vez de um bot, ele joga um lance que o domínio aceita, e a sala é avisada', async () => {
    const t = anApplication()
    const { ana, gameId } = await againstFugitiveBot(t)

    expect(await t.app.playBots(ana.roomCode)).toEqual({ ok: true, value: true })
    const events = await t.games.load(gameId)
    expect(events.map((event) => event.type)).toContain('FugitiveMoved')
    expect(t.publisher.notifications).toEqual([
      { type: 'GameChanged', roomCode: ana.roomCode, from: 1 },
    ])
  })

  it('na vez de uma pessoa, não joga nada', async () => {
    const t = anApplication()
    const { ana, gameId } = await againstFugitiveBot(t)
    unwrap(await t.app.playBots(ana.roomCode))
    const before = await t.games.load(gameId)
    t.publisher.notifications.length = 0

    expect(await t.app.playBots(ana.roomCode)).toEqual({ ok: true, value: false })
    expect(await t.games.load(gameId)).toEqual(before)
    expect(t.publisher.notifications).toEqual([])
  })

  it('os bots detetives jogam um lance por chamada, em sequência, até a vez voltar à pessoa', async () => {
    const t = anApplication()
    const ana = await hostedByAna(t)
    unwrap(await t.app.chooseRole(ana, 'fugitive'))
    unwrap(await t.app.addBot(ana, { role: 'detective', difficulty: 'hard' }))
    unwrap(await t.app.addBot(ana, { role: 'detective', difficulty: 'easy' }))
    t.random.push(...drawValues(tinyCity().startStations, [1, 17, 18]))
    unwrap(await t.app.startGame(ana))
    const gameId = (await t.rooms.get(ana.roomCode))?.room.gameId ?? ''
    unwrap(await t.app.play(ana, moveFugitive(2, 'taxi')))

    expect(await t.app.playBots(ana.roomCode)).toEqual({ ok: true, value: true })
    expect(await t.app.playBots(ana.roomCode)).toEqual({ ok: true, value: true })
    expect(await t.app.playBots(ana.roomCode)).toEqual({ ok: true, value: false })

    const events = await t.games.load(gameId)
    const moved = events.flatMap((event) =>
      event.type === 'DetectiveMoved' ? [event.detectiveId] : [],
    )
    expect(moved).toEqual(['detective-1', 'detective-2'])
    const state = replay(events)
    expect(state.status === 'in-progress' && state.turn.actor).toBe('fugitive')
  })

  it('sem partida em andamento, não joga nada', async () => {
    const t = anApplication()
    const ana = await hostedByAna(t)
    unwrap(await t.app.addBot(ana, { role: 'fugitive', difficulty: 'hard' }))

    expect(await t.app.playBots(ana.roomCode)).toEqual({ ok: true, value: false })
    expect(await t.app.playBots('ZZZZZZ')).toEqual({ ok: false, error: { type: 'RoomNotFound' } })
  })
})
