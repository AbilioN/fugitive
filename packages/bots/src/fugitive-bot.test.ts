import { stationId, type ActiveGame, type CityGraph } from '@foragido/domain'
import { aGame, aGraph } from '@foragido/domain/testing'
import { describe, expect, it } from 'vitest'
import type { Scored } from './choose'
import { fugitiveOptions, type FugitiveCommand } from './fugitive-bot'

/** Uma linha de táxi: 1 — 2 — 3 — 4 — 5 — 6 — 7. */
const line = aGraph()
  .withTaxi(1, 2)
  .withTaxi(2, 3)
  .withTaxi(3, 4)
  .withTaxi(4, 5)
  .withTaxi(5, 6)
  .withTaxi(6, 7)
  .build()

/** O lance de maior nota. */
function best(graph: CityGraph, state: ActiveGame): FugitiveCommand {
  const options = fugitiveOptions(graph, state, [state.fugitive.station])
  const [top] = [...options].sort((a, b) => b.score - a.score) as [Scored<FugitiveCommand>]
  return top.option
}

/** Onde o fugitivo termina com o comando. */
const destination = (command: FugitiveCommand) =>
  command.type === 'MoveFugitive' ? command.move.to : command.second.to

describe('Bot fugitivo: notas dos lances', () => {
  it('não para onde um detetive alcança na próxima vez, se houver outra saída', () => {
    // De 3, pode ir para 2 ou 4; o detetive em 5 alcança 4.
    const state = aGame().withFugitiveAt(3).withDetectivesAt(5).build()

    expect(destination(best(line, state))).toBe(2)
  })

  it('entre saídas seguras, prefere a mais longe dos detetives', () => {
    // De 3, 2 fica a 5 lances do detetive em 7, e 4 fica a 3.
    const state = aGame().withFugitiveAt(3).withDetectivesAt(7).build()

    expect(destination(best(line, state))).toBe(2)
  })

  it('usa o movimento duplo quando todo lance simples para ao alcance de um detetive', () => {
    // De 3, os detetives em 1 e 5 alcançam 2 e 4. Indo e voltando, ele fica em 3, fora do alcance.
    const state = aGame().withFugitiveAt(3).withDetectivesAt(1, 5).build()

    const command = best(line, state)

    expect(command.type).toBe('DoubleMoveFugitive')
    expect(destination(command)).toBe(3)
  })

  it('não gasta o movimento duplo quando um lance simples é seguro', () => {
    const state = aGame().withFugitiveAt(3).withDetectivesAt(7).build()

    expect(fugitiveOptions(line, state, [stationId(3)]).map(({ option }) => option.type)).toEqual(
      expect.not.arrayContaining(['DoubleMoveFugitive']),
    )
  })

  it('depois de uma aparição, usa o preto para esconder por qual transporte saiu', () => {
    // De 10 sai um táxi, um ônibus, um metrô e uma barca: de preto, pode ter ido para qualquer um.
    const hub = aGraph()
      .withTaxi(10, 11)
      .withBus(10, 12)
      .withMetro(10, 13)
      .withFerry(10, 14)
      .withTaxi(11, 20)
      .withTaxi(12, 20)
      .withTaxi(13, 20)
      .withTaxi(14, 21)
      .withTaxi(20, 30)
      .build()
    const state = aGame().withFugitiveAt(10).withDetectivesAt(30).build()

    const command = best(hub, state)

    expect(command.type === 'MoveFugitive' && command.move.ticket).toBe('black')
  })

  it('não gasta o preto quando ele não esconde nada', () => {
    // Na linha só há táxi: de preto ou de táxi, os detetives deduzem o mesmo.
    const state = aGame().withFugitiveAt(3).withDetectivesAt(7).build()

    const command = best(line, state)

    expect(command.type === 'MoveFugitive' && command.move.ticket).toBe('taxi')
  })
})
