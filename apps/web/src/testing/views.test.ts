import {
  DetectiveGameStateSchema,
  FugitiveGameStateSchema,
  RoomViewSchema,
} from '@foragido/contracts'
import { describe, expect, it } from 'vitest'
import { aPlayingRoom, aRoom, detectiveState, fugitiveState } from './views'

describe('Visões de exemplo dos testes do cliente', () => {
  it('seguem o contrato do servidor', () => {
    expect(RoomViewSchema.safeParse(aRoom()).error).toBeUndefined()
    expect(RoomViewSchema.safeParse(aPlayingRoom()).error).toBeUndefined()
    expect(FugitiveGameStateSchema.safeParse(fugitiveState()).error).toBeUndefined()
    expect(DetectiveGameStateSchema.safeParse(detectiveState()).error).toBeUndefined()
  })
})
