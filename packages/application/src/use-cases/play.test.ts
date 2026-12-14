import { err } from '@foragido/domain'
import { moveDetective, moveFugitive, tinyCity } from '@foragido/domain/testing'
import { describe, expect, it } from 'vitest'
import type { GameRepository as GamePort } from '../ports'
import { inMemoryGames } from '../testing/fakes'
import { anApplication, sessionOf, unwrap, type TestApplication } from '../testing/harness'
import { drawValues } from '../testing/random'

const settings = { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 }

/** Ana (anfitriã) controla os dois detetives e Bia é o fugitivo, que começa na estação 1. */
async function playing(t: TestApplication, detectivesAt: [number, number] = [9, 12]) {
  const ana = sessionOf(unwrap(await t.app.createRoom({ nickname: 'Ana', settings })))
  const bia = sessionOf(unwrap(await t.app.joinRoom({ roomCode: ana.roomCode, nickname: 'Bia' })))
  unwrap(await t.app.chooseRole(ana, 'detective'))
  unwrap(await t.app.chooseRole(bia, 'fugitive'))
  t.random.push(...drawValues(tinyCity().startStations, [1, ...detectivesAt]))
  unwrap(await t.app.startGame(ana))
  t.publisher.notifications.length = 0
  return { ana, bia, gameId: 'id-3' }
}

describe('Jogar', () => {
  it('o fugitivo joga na vez dele, e a sala é avisada a partir da versão anterior', async () => {
    const t = anApplication()
    const { bia, gameId } = await playing(t)

    expect(await t.app.play(bia, moveFugitive(2, 'taxi'))).toEqual({ ok: true, value: undefined })
    expect(await t.games.load(gameId)).toHaveLength(2)
    expect(t.publisher.notifications).toEqual([
      { type: 'GameChanged', roomCode: bia.roomCode, from: 1 },
    ])
  })

  it('o detetive joga com as peças que controla', async () => {
    const t = anApplication()
    const { ana, bia } = await playing(t)
    unwrap(await t.app.play(bia, moveFugitive(2, 'taxi')))

    expect(await t.app.play(ana, moveDetective('detective-1', 10, 'taxi'))).toEqual({
      ok: true,
      value: undefined,
    })
  })

  it('ninguém move uma peça que não controla', async () => {
    const t = anApplication()
    const { ana, bia, gameId } = await playing(t)

    expect(await t.app.play(ana, moveFugitive(2, 'taxi'))).toEqual({
      ok: false,
      error: { type: 'NotYourPiece' },
    })
    expect(await t.app.play(bia, moveDetective('detective-1', 10, 'taxi'))).toEqual({
      ok: false,
      error: { type: 'NotYourPiece' },
    })
    expect(await t.games.load(gameId)).toHaveLength(1)
    expect(t.publisher.notifications).toEqual([])
  })

  it('o domínio continua decidindo a vez e a legalidade do lance', async () => {
    const t = anApplication()
    const { ana, bia } = await playing(t)

    expect(await t.app.play(ana, moveDetective('detective-1', 10, 'taxi'))).toEqual({
      ok: false,
      error: { type: 'NotYourTurn' },
    })
    expect(await t.app.play(bia, moveFugitive(24, 'taxi'))).toEqual({
      ok: false,
      error: { type: 'IllegalMove', reason: 'no-connection' },
    })
  })

  it('a captura encerra a partida e a sala', async () => {
    const t = anApplication()
    const { ana, bia } = await playing(t, [8, 12])
    unwrap(await t.app.play(bia, moveFugitive(2, 'taxi')))
    t.publisher.notifications.length = 0

    unwrap(await t.app.play(ana, moveDetective('detective-1', 2, 'taxi')))

    expect((await t.rooms.get(ana.roomCode))?.room.status).toBe('finished')
    expect(t.publisher.notifications).toEqual([
      { type: 'RoomChanged', roomCode: ana.roomCode },
      { type: 'GameChanged', roomCode: ana.roomCode, from: 2 },
    ])
    expect(await t.app.play(bia, moveFugitive(3, 'taxi'))).toEqual({
      ok: false,
      error: { type: 'GameOver' },
    })
  })

  it('no lobby ainda não há partida', async () => {
    const t = anApplication()
    const ana = sessionOf(unwrap(await t.app.createRoom({ nickname: 'Ana', settings })))

    expect(await t.app.play(ana, moveFugitive(2, 'taxi'))).toEqual({
      ok: false,
      error: { type: 'NoGame' },
    })
  })

  it('se outra escrita passou na frente, o lance é recusado sem efeito', async () => {
    const games = inMemoryGames()
    const conflict = { type: 'ConcurrencyConflict' as const }
    const conflicting: GamePort = {
      ...games,
      append: (gameId, version, events) =>
        version === 0 ? games.append(gameId, version, events) : Promise.resolve(err(conflict)),
    }
    const t = anApplication({}, { games: conflicting })
    const { bia } = await playing(t)

    expect(await t.app.play(bia, moveFugitive(2, 'taxi'))).toEqual({ ok: false, error: conflict })
    expect(t.publisher.notifications).toEqual([])
  })
})
