import { moveFugitive, tinyCity } from '@foragido/domain/testing'
import { describe, expect, it } from 'vitest'
import { anApplication, sessionOf, unwrap, type TestApplication } from '../testing/harness'
import { drawValues } from '../testing/random'

const settings = { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 }

/** Ana (anfitriã) controla os dois detetives e Bia é o fugitivo, que começa na estação 1. */
async function playing(t: TestApplication) {
  const ana = sessionOf(unwrap(await t.app.createRoom({ nickname: 'Ana', settings })))
  const bia = sessionOf(unwrap(await t.app.joinRoom({ roomCode: ana.roomCode, nickname: 'Bia' })))
  unwrap(await t.app.chooseRole(ana, 'detective'))
  unwrap(await t.app.chooseRole(bia, 'fugitive'))
  t.random.push(...drawValues(tinyCity().startStations, [1, 9, 12]))
  unwrap(await t.app.startGame(ana))
  return { ana, bia }
}

describe('Estado da partida para cada jogador', () => {
  it('o detetive recebe a visão de detetive, sem a posição do fugitivo', async () => {
    const t = anApplication()
    const { ana } = await playing(t)

    const update = unwrap(await t.app.gameUpdate(ana))

    expect(update.version).toBe(1)
    expect(update.view.role).toBe('detective')
    expect(update.view.fugitive).not.toHaveProperty('station')
    expect(update.view.controlledPieces).toEqual(['detective-1', 'detective-2'])
    expect(update.events).toEqual([])
  })

  it('o fugitivo recebe a visão completa', async () => {
    const t = anApplication()
    const { bia } = await playing(t)

    const { view } = unwrap(await t.app.gameUpdate(bia))

    expect(view.role === 'fugitive' && view.fugitive.station).toBe(1)
  })

  it('a partir de uma versão, vêm os eventos novos, projetados pelo papel', async () => {
    const t = anApplication()
    const { ana, bia } = await playing(t)
    unwrap(await t.app.play(bia, moveFugitive(2, 'taxi')))

    expect(unwrap(await t.app.gameUpdate(ana, 1)).events).toEqual([
      { type: 'FugitiveMoved', round: 1, ticket: 'taxi' },
    ])
    expect(unwrap(await t.app.gameUpdate(bia, 1)).events).toEqual([
      { type: 'FugitiveMoved', round: 1, ticket: 'taxi', to: 2 },
    ])
  })

  it('sem partida iniciada, não há estado de partida', async () => {
    const t = anApplication()
    const ana = sessionOf(unwrap(await t.app.createRoom({ nickname: 'Ana', settings })))

    expect(await t.app.gameUpdate(ana)).toEqual({ ok: false, error: { type: 'NoGame' } })
  })

  it('a sala precisa existir', async () => {
    const t = anApplication()

    expect(await t.app.gameUpdate({ roomCode: 'ZZZZZZ', playerId: 'id-1' })).toEqual({
      ok: false,
      error: { type: 'RoomNotFound' },
    })
  })
})
