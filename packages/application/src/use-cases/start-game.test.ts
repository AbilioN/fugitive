import { BASE_RULES, CityGraph, roomRules } from '@foragido/domain'
import { aGraph, tinyCity, tinyCityDefinition } from '@foragido/domain/testing'
import { describe, expect, it } from 'vitest'
import { anApplication, sessionOf, unwrap, type TestApplication } from '../testing/harness'
import { drawValues } from '../testing/random'

const settings = { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 }

/** Ana (anfitriã) é detetive e Bia é o fugitivo. */
async function readyRoom(t: TestApplication, roomSettings = settings) {
  const host = sessionOf(
    unwrap(await t.app.createRoom({ nickname: 'Ana', settings: roomSettings })),
  )
  const guest = sessionOf(
    unwrap(await t.app.joinRoom({ roomCode: host.roomCode, nickname: 'Bia' })),
  )
  unwrap(await t.app.chooseRole(host, 'detective'))
  unwrap(await t.app.chooseRole(guest, 'fugitive'))
  t.publisher.notifications.length = 0
  return { host, guest }
}

const startStations = tinyCity().startStations

describe('Iniciar a partida', () => {
  it('as posições saem do sorteio, e o início fica registrado na partida da sala', async () => {
    const t = anApplication()
    const { host } = await readyRoom(t)
    t.random.push(...drawValues(startStations, [1, 9, 12]))

    expect(await t.app.startGame(host)).toEqual({ ok: true, value: undefined })

    const { room } = (await t.rooms.get(host.roomCode)) ?? {}
    expect(room).toMatchObject({ status: 'playing', gameId: 'id-3' })
    expect(await t.games.load('id-3')).toEqual([
      {
        type: 'GameStarted',
        mapId: 'tiny-city',
        rules: BASE_RULES,
        fugitiveStation: 1,
        detectives: [
          { id: 'detective-1', kind: 'detective', station: 9 },
          { id: 'detective-2', kind: 'detective', station: 12 },
        ],
      },
    ])
  })

  it('avisa a sala e a partida, que começa da versão 0', async () => {
    const t = anApplication()
    const { host } = await readyRoom(t)
    await t.app.startGame(host)

    expect(t.publisher.notifications).toEqual([
      { type: 'RoomChanged', roomCode: host.roomCode },
      { type: 'GameChanged', roomCode: host.roomCode, from: 0 },
    ])
  })

  it('no modo policial, os policiais da sala entram na partida', async () => {
    const t = anApplication()
    const withPolice = { ...settings, police: 1 }
    const { host } = await readyRoom(t, withPolice)
    t.random.push(...drawValues(startStations, [1, 9, 12, 18]))
    await t.app.startGame(host)

    expect((await t.games.load('id-3'))[0]).toMatchObject({
      rules: roomRules(withPolice),
      detectives: [
        { id: 'detective-1', kind: 'detective', station: 9 },
        { id: 'detective-2', kind: 'detective', station: 12 },
        { id: 'police-1', kind: 'police', station: 18 },
      ],
    })
  })

  it('a partida usa as regras próprias da cidade, com os policiais da sala (ADR-0010)', async () => {
    const rules = { maxRounds: 20, revealRounds: [3, 8, 13, 18, 20], doubleMoves: 1 }
    const city = CityGraph.create({ ...tinyCityDefinition, id: 'variante', rules })
    if (!city.ok) throw new Error('a variante do tiny-city deveria ser válida')
    const t = anApplication({ variante: city.value })
    const { host } = await readyRoom(t, { ...settings, mapId: 'variante', police: 1 })
    await t.app.startGame(host)

    expect((await t.games.load('id-3'))[0]).toMatchObject({
      rules: { ...BASE_RULES, ...rules, maxPolice: 1 },
    })
  })

  it('só o anfitrião inicia, e nada é registrado', async () => {
    const t = anApplication()
    const { guest } = await readyRoom(t)

    expect(await t.app.startGame(guest)).toEqual({ ok: false, error: { type: 'NotHost' } })
    expect((await t.rooms.get(guest.roomCode))?.room.status).toBe('lobby')
    expect(t.publisher.notifications).toEqual([])
  })

  it('a sala precisa estar pronta', async () => {
    const t = anApplication()
    const { host, guest } = await readyRoom(t)
    await t.app.chooseRole(guest, null)

    expect(await t.app.startGame(host)).toEqual({
      ok: false,
      error: { type: 'NotReady', problem: 'no-fugitive' },
    })
  })

  it('o mapa precisa ter estações de início para todas as peças', async () => {
    const tiny = aGraph().withTaxi(1, 2).withTaxi(2, 3).withStartStations(1, 2).build()
    const t = anApplication({ mini: tiny })
    const { host } = await readyRoom(t, { ...settings, mapId: 'mini' })

    expect(await t.app.startGame(host)).toEqual({
      ok: false,
      error: { type: 'NotEnoughStartStations', available: 2, requested: 3 },
    })
    expect((await t.rooms.get(host.roomCode))?.room.status).toBe('lobby')
  })
})
