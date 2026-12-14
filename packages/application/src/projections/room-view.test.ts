import { chooseRole, createRoom, joinRoom, startRoom, type Room } from '@foragido/domain'
import { describe, expect, it } from 'vitest'
import { projectRoom } from './room-view'

function unwrap<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(JSON.stringify(result.error))
  return result.value
}

function playingRoom(): Room {
  let room = unwrap(
    createRoom({
      code: 'ABC234',
      host: { id: 'p1', nickname: 'Ana' },
      settings: { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 },
    }),
  )
  room = unwrap(joinRoom(room, { id: 'p2', nickname: 'Bia' }))
  room = unwrap(chooseRole(room, 'p1', 'detective'))
  room = unwrap(chooseRole(room, 'p2', 'fugitive'))
  return unwrap(startRoom(room, 'p1', 'game-1'))
}

describe('Visão da sala', () => {
  it('é pública: código, anfitrião, configuração, jogadores com papel e presença, e as peças', () => {
    expect(projectRoom(playingRoom())).toEqual({
      code: 'ABC234',
      hostId: 'p1',
      settings: { mapId: 'tiny-city', detectives: 2, police: 0, deduction: true, turnSeconds: 60 },
      players: [
        { id: 'p1', nickname: 'Ana', role: 'detective', connected: false, bot: null },
        { id: 'p2', nickname: 'Bia', role: 'fugitive', connected: false, bot: null },
      ],
      status: 'playing',
      assignment: {
        fugitive: 'p2',
        pieces: [
          { pieceId: 'detective-1', kind: 'detective', controller: 'p1' },
          { pieceId: 'detective-2', kind: 'detective', controller: 'p1' },
        ],
      },
    })
  })

  it('não expõe o id interno da partida', () => {
    expect(projectRoom(playingRoom())).not.toHaveProperty('gameId')
  })
})
