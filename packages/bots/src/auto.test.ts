import { BASE_RULES, gameDecider, stationId, type GameCommand } from '@foragido/domain'
import { aGame, aGraph, asActive, play, seededRandom, tinyCity } from '@foragido/domain/testing'
import { describe, expect, it } from 'vitest'
import { autoCommand } from './auto'
import { botCommand } from './bot'

/** Uma linha de táxi: 1 — 2 — 3 — 4 — 5. */
const line = aGraph().withTaxi(1, 2).withTaxi(2, 3).withTaxi(3, 4).withTaxi(4, 5).build()

describe('Lance automático (o tempo da vez acabou)', () => {
  it('o fugitivo não gasta o movimento duplo, mesmo cercado', () => {
    // Cercado em 3 pelos detetives em 1 e 5: o bot difícil fugiria com o duplo.
    const state = aGame().withFugitiveAt(3).withDetectivesAt(1, 5).build()

    expect(botCommand(line, state, [], 'hard', seededRandom(1)).type).toBe('DoubleMoveFugitive')
    expect(autoCommand(line, state, [], seededRandom(1))).toMatchObject({
      type: 'MoveFugitive',
      move: { ticket: 'taxi' },
    })
  })

  it('o fugitivo não gasta o preto quando há outro bilhete', () => {
    // De 10, de preto ele esconderia o transporte; o lance automático vai de táxi, ônibus ou metrô.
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

    const command = botCommand(hub, state, [], 'hard', seededRandom(1))
    expect(command.type === 'MoveFugitive' && command.move.ticket).toBe('black')
    const auto = autoCommand(hub, state, [], seededRandom(1))
    expect(auto.type === 'MoveFugitive' && auto.move.ticket).not.toBe('black')
  })

  it('o fugitivo foge do alcance dos detetives, se puder', () => {
    // De 3, pode ir para 2 ou 4; o detetive em 5 alcança 4.
    const state = aGame().withFugitiveAt(3).withDetectivesAt(5).build()

    expect(autoCommand(line, state, [], seededRandom(1))).toMatchObject({
      type: 'MoveFugitive',
      move: { to: 2 },
    })
  })

  it('o fugitivo só usa o preto se não houver outro lance', () => {
    // De 1, só a barca sai, e ela só aceita o bilhete preto.
    const ferry = aGraph().withFerry(1, 2).withTaxi(2, 3).withTaxi(3, 4).build()
    const state = aGame().withFugitiveAt(1).withDetectivesAt(4).build()

    expect(autoCommand(ferry, state, [], seededRandom(1))).toMatchObject({
      type: 'MoveFugitive',
      move: { to: 2, ticket: 'black' },
    })
  })

  it('o detetive joga como o bot difícil, só com o que os detetives sabem', () => {
    const graph = tinyCity()
    const game = gameDecider(graph)
    const begin: GameCommand = {
      type: 'StartGame',
      rules: BASE_RULES,
      fugitive: stationId(1),
      detectives: [
        { id: 'd1', kind: 'detective', station: stationId(9) },
        { id: 'd2', kind: 'detective', station: stationId(16) },
      ],
    }
    const { state, events } = play(game, game.initialState, begin, {
      type: 'MoveFugitive',
      move: { to: stationId(2), ticket: 'taxi' },
    })
    const active = asActive(state)

    for (let seed = 0; seed < 5; seed++) {
      expect(autoCommand(graph, active, events, seededRandom(seed))).toEqual(
        botCommand(graph, active, events, 'hard', seededRandom(seed)),
      )
    }
  })
})
