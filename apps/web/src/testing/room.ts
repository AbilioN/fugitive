import type { GameState, RoomViewDto } from '@foragido/contracts'
import { flushPromises } from '@vue/test-utils'
import RoomView from '../room/RoomView.vue'
import type { Seat } from '../session/seats'
import { mountWithServices } from './mount'
import { JOINED_ANA, JOINED_BIA } from './services'

export const ANA: Seat = { ...JOINED_ANA, nickname: 'Ana' }
export const BIA: Seat = { ...JOINED_BIA, nickname: 'Bia' }

/** Abre `/sala/ABC234` com a vaga na aba e entrega o estado indicado pelo "servidor". */
export async function openRoom({
  seat = ANA,
  room,
  game,
  path = '/sala/ABC234',
}: { seat?: Seat | null; room?: RoomViewDto; game?: GameState; path?: string } = {}) {
  const setup = await mountWithServices(RoomView, {
    path,
    prepare: ({ services }) => {
      if (seat) services.seats.remember(seat)
    },
  })
  await flushPromises()
  if (seat) {
    const { handlers } = setup.realtime.last
    handlers.status('online')
    if (room) handlers.room(room)
    if (game) handlers.game(game)
    await flushPromises()
  }
  return setup
}
