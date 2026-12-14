import { createRoom, type GameEvent, type Room } from '@foragido/domain'
import { beforeEach, describe, expect, it } from 'vitest'
import type { GameRepository, RoomRepository, SessionStore } from '../ports'

/**
 * Suítes de contrato dos ports de persistência. Rodam contra os fakes da aplicação e contra os
 * adapters do servidor, para que os dois se comportem igual.
 */

export function aRoom(code: string): Room {
  const result = createRoom({
    code,
    host: { id: `${code}-host`, nickname: 'Ana' },
    settings: { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 },
  })
  if (!result.ok) throw new Error(JSON.stringify(result.error))
  return result.value
}

const round = (value: number): GameEvent => ({ type: 'RoundAdvanced', round: value })

export function describeRoomRepositoryContract(name: string, create: () => RoomRepository): void {
  describe(`${name}: contrato do RoomRepository`, () => {
    let rooms: RoomRepository
    beforeEach(() => {
      rooms = create()
    })

    it('uma sala que não existe não é encontrada', async () => {
      expect(await rooms.get('ABC234')).toBeUndefined()
    })

    it('guarda e devolve a sala com o instante em que ficou ociosa e o início da vez', async () => {
      const record = { room: aRoom('ABC234'), idleSince: 10, turnStartedAt: 7 }
      await rooms.save(record)

      expect(await rooms.get('ABC234')).toEqual(record)
    })

    it('salvar de novo substitui a versão anterior', async () => {
      await rooms.save({ room: aRoom('ABC234'), idleSince: 10, turnStartedAt: null })
      await rooms.save({ room: aRoom('ABC234'), idleSince: null, turnStartedAt: null })

      expect((await rooms.get('ABC234'))?.idleSince).toBeNull()
    })

    it('apaga a sala', async () => {
      await rooms.save({ room: aRoom('ABC234'), idleSince: 10, turnStartedAt: null })
      await rooms.delete('ABC234')

      expect(await rooms.get('ABC234')).toBeUndefined()
    })

    it('lista as salas sem conexão desde o instante de corte ou antes', async () => {
      await rooms.save({ room: aRoom('AAAAAA'), idleSince: 5, turnStartedAt: null })
      await rooms.save({ room: aRoom('BBBBBB'), idleSince: 10, turnStartedAt: null })
      await rooms.save({ room: aRoom('CCCCCC'), idleSince: 11, turnStartedAt: null })
      await rooms.save({ room: aRoom('DDDDDD'), idleSince: null, turnStartedAt: null })

      expect((await rooms.listIdle(10)).sort()).toEqual(['AAAAAA', 'BBBBBB'])
    })
  })
}

export function describeGameRepositoryContract(name: string, create: () => GameRepository): void {
  describe(`${name}: contrato do GameRepository`, () => {
    let games: GameRepository
    beforeEach(() => {
      games = create()
    })

    it('uma partida que não existe não tem eventos', async () => {
      expect(await games.load('game-1')).toEqual([])
    })

    it('acrescenta eventos e devolve a nova versão', async () => {
      expect(await games.append('game-1', 0, [round(1), round(2)])).toEqual({ ok: true, value: 2 })
      expect(await games.append('game-1', 2, [round(3)])).toEqual({ ok: true, value: 3 })

      expect(await games.load('game-1')).toEqual([round(1), round(2), round(3)])
    })

    it('recusa eventos escritos sobre uma versão antiga, sem guardar nada', async () => {
      await games.append('game-1', 0, [round(1)])

      expect(await games.append('game-1', 0, [round(9)])).toEqual({
        ok: false,
        error: { type: 'ConcurrencyConflict' },
      })
      expect(await games.load('game-1')).toEqual([round(1)])
    })

    it('as partidas são independentes', async () => {
      await games.append('game-1', 0, [round(1)])
      await games.append('game-2', 0, [round(2)])

      expect(await games.load('game-2')).toEqual([round(2)])
    })

    it('apaga a partida', async () => {
      await games.append('game-1', 0, [round(1)])
      await games.delete('game-1')

      expect(await games.load('game-1')).toEqual([])
    })
  })
}

export function describeSessionStoreContract(name: string, create: () => SessionStore): void {
  describe(`${name}: contrato do SessionStore`, () => {
    let sessions: SessionStore
    beforeEach(() => {
      sessions = create()
    })

    it('um token desconhecido não tem sessão', async () => {
      expect(await sessions.find('token-x')).toBeUndefined()
    })

    it('guarda a sessão de cada token', async () => {
      await sessions.save('token-1', { roomCode: 'ABC234', playerId: 'p1' })

      expect(await sessions.find('token-1')).toEqual({ roomCode: 'ABC234', playerId: 'p1' })
    })

    it('apaga as sessões de uma sala, e só dela', async () => {
      await sessions.save('token-1', { roomCode: 'ABC234', playerId: 'p1' })
      await sessions.save('token-2', { roomCode: 'ABC234', playerId: 'p2' })
      await sessions.save('token-3', { roomCode: 'XYZ789', playerId: 'p3' })
      await sessions.deleteRoom('ABC234')

      expect(await sessions.find('token-1')).toBeUndefined()
      expect(await sessions.find('token-2')).toBeUndefined()
      expect(await sessions.find('token-3')).toEqual({ roomCode: 'XYZ789', playerId: 'p3' })
    })
  })
}
