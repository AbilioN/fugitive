import { stationId, type ActiveGame, type CityGraph, type MoveDetective } from '@foragido/domain'
import { aGame, aGraph } from '@foragido/domain/testing'
import { describe, expect, it } from 'vitest'
import type { Scored } from './choose'
import { detectiveOptions } from './detective-bot'
import type { DetectiveKnowledge } from './knowledge'

/** Uma linha de táxi: 1 — 2 — … — 9. */
const line = aGraph()
  .withTaxi(1, 2)
  .withTaxi(2, 3)
  .withTaxi(3, 4)
  .withTaxi(4, 5)
  .withTaxi(5, 6)
  .withTaxi(6, 7)
  .withTaxi(7, 8)
  .withTaxi(8, 9)
  .build()

/** O que os detetives sabem da partida montada, com as posições possíveis dadas. */
const knowing = (state: ActiveGame, ...possible: number[]): DetectiveKnowledge => ({
  round: state.round,
  rules: state.rules,
  turn: state.turn,
  detectives: state.detectives,
  log: state.log,
  lastRevealed: state.lastRevealed,
  fugitive: { wallet: state.fugitive.wallet, doubleMoves: state.fugitive.doubleMoves },
  possible: possible.map(stationId),
})

/** O lance de maior nota. */
function best(graph: CityGraph, knowledge: DetectiveKnowledge): MoveDetective {
  const options = detectiveOptions(graph, knowledge)
  const [top] = [...options].sort((a, b) => b.score - a.score) as [Scored<MoveDetective>]
  return top.option
}

describe('Bot detetive: notas dos lances', () => {
  it('captura quando o fugitivo só pode estar numa estação que ele alcança', () => {
    const state = aGame().withFugitiveAt(4).withDetectivesAt(3).onDetectivesTurn().build()

    expect(best(line, knowing(state, 4)).move.to).toBe(4)
  })

  it('se aproxima das posições possíveis', () => {
    const state = aGame().withFugitiveAt(8).withDetectivesAt(3).onDetectivesTurn().build()

    expect(best(line, knowing(state, 8)).move.to).toBe(4)
  })

  it('cerca o lado que nenhum outro detetive cobre, em vez de empilhar', () => {
    // O fugitivo está em 1 ou em 9. O d1, em 2, já cuida do 1; o d2, em 5, vai para o lado do 9.
    const state = aGame().withFugitiveAt(9).withDetectivesAt(2, 5).onDetectivesTurn(1).build()

    const move = best(line, knowing(state, 1, 9))

    expect(move.detectiveId).toBe('d2')
    expect(move.move.to).toBe(6)
  })

  it('não gasta o metrô quando o táxi chega no mesmo lugar', () => {
    const graph = aGraph().withTaxi(1, 2).withMetro(1, 2).withTaxi(2, 3).build()
    const state = aGame().withFugitiveAt(3).withDetectivesAt(1).onDetectivesTurn().build()

    expect(best(graph, knowing(state, 3)).move.ticket).toBe('taxi')
  })

  it('não para onde vai ficar sem bilhete para sair', () => {
    // 10 — 1 — 2 — 3 de táxi, e 3 — 4 de ônibus. Com o último táxi, em 1 ele ficaria preso.
    const graph = aGraph().withTaxi(10, 1).withTaxi(1, 2).withTaxi(2, 3).withBus(3, 4).build()
    const state = aGame()
      .withFugitiveAt(10)
      .withDetectivesAt(2)
      .withDetectiveTickets('d1', { taxi: 1, bus: 1 })
      .onDetectivesTurn()
      .build()

    expect(best(graph, knowing(state, 10)).move.to).toBe(3)
  })
})
