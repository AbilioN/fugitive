import { describe, expect, it } from 'vitest'
import { BASE_RULES } from '../rules/game-rules'
import { stationId } from '../shared/station-id'
import { aGraph } from '../testing/graph-builder'
import type { TicketType } from '../tickets/ticket'
import { nextPossibleLocations, possibleLocations } from './possible-locations'
import type { PublicGameEvent } from './public-events'

//  1 —táxi— 2 —táxi— 3 ~barca~ 6
//  |                           |
// ônibus                      táxi
//  |                           |
//  4 ———————— metrô ——————————— 5
const graph = aGraph()
  .withTaxi(1, 2)
  .withTaxi(2, 3)
  .withBus(1, 4)
  .withMetro(4, 5)
  .withFerry(3, 6)
  .withTaxi(5, 6)
  .withStartStations(1, 3, 5)
  .build()

/** O início público: detetives `d1`, `d2`… nas estações dadas. */
const started = (...detectives: number[]): PublicGameEvent => ({
  type: 'GameStarted',
  mapId: 'grafo-de-teste',
  rules: BASE_RULES,
  detectives: detectives.map((station, index) => ({
    id: `d${String(index + 1)}`,
    kind: 'detective',
    station: stationId(station),
  })),
})

const fugitiveMoved = (round: number, ticket: TicketType): PublicGameEvent => ({
  type: 'FugitiveMoved',
  round,
  ticket,
})

const possible = (...events: PublicGameEvent[]) => possibleLocations(graph, events)

describe('Posições possíveis do fugitivo: o início e o bilhete usado', () => {
  it('antes do primeiro lance, o fugitivo está numa das estações de início sem detetive', () => {
    expect(possible(started(5))).toEqual([1, 3])
  })

  it('um lance de táxi leva só pelas conexões de táxi', () => {
    expect(possible(started(3, 5), fugitiveMoved(1, 'taxi'))).toEqual([2])
  })

  it('um lance de ônibus ou de metrô segue o transporte do bilhete', () => {
    expect(possible(started(3, 5), fugitiveMoved(1, 'bus'))).toEqual([4])
    expect(possible(started(1, 3), fugitiveMoved(1, 'metro'))).toEqual([4])
  })

  it('o bilhete preto leva por qualquer conexão, inclusive a barca', () => {
    expect(possible(started(1, 5), fugitiveMoved(1, 'black'))).toEqual([2, 6])
  })

  it('um bilhete comum não atravessa a barca', () => {
    expect(possible(started(1, 5), fugitiveMoved(1, 'taxi'))).toEqual([2])
  })
})

const detectiveMoved = (detectiveId: string, from: number, to: number): PublicGameEvent => ({
  type: 'DetectiveMoved',
  detectiveId,
  ticket: 'taxi',
  from: stationId(from),
  to: stationId(to),
})

describe('Posições possíveis do fugitivo: o que os detetives eliminam', () => {
  it('o fugitivo não pode ter ido para uma estação ocupada por um detetive', () => {
    // Candidatas {1, 3}; de táxi, iriam para 2. Com um detetive em 2, nenhuma sobra.
    expect(possible(started(5, 2), fugitiveMoved(1, 'taxi'))).toEqual([])
    // Candidata {3}; de preto, 2 ou 6. O detetive que se moveu para 6 antes do lance a elimina.
    expect(possible(started(1, 5), detectiveMoved('d2', 5, 6), fugitiveMoved(2, 'black'))).toEqual([
      2,
    ])
  })

  it('a estação em que um detetive parou sem capturar sai das possibilidades', () => {
    // Candidata {3}; de preto, vai para {2, 6}.
    const events = [started(1, 5), fugitiveMoved(1, 'black')]
    expect(possible(...events)).toEqual([2, 6])

    expect(possible(...events, detectiveMoved('d2', 5, 6))).toEqual([2])
  })
})

describe('Posições possíveis do fugitivo: aparições, movimento duplo e captura', () => {
  const revealed = (round: number, station: number): PublicGameEvent => ({
    type: 'FugitiveRevealed',
    round,
    station: stationId(station),
  })

  it('uma aparição reduz as possibilidades à estação revelada', () => {
    // Candidatas {1, 3, 5}; de táxi, {2, 6}. A aparição diz que é 6.
    const events = [started(4), fugitiveMoved(1, 'taxi'), revealed(1, 6)]
    expect(possible(...events)).toEqual([6])

    // E a partir dela o conjunto volta a crescer pelos bilhetes seguintes.
    expect(possible(...events, fugitiveMoved(2, 'taxi'))).toEqual([5])
  })

  it('no movimento duplo, as possibilidades crescem duas vezes, sem os detetives no meio', () => {
    expect(
      // Candidatas {1, 3}; de táxi, {2}; de novo de táxi, {1, 3}.
      possible(
        started(5),
        { type: 'DoubleMoveUsed', round: 1 },
        fugitiveMoved(1, 'taxi'),
        fugitiveMoved(2, 'taxi'),
      ),
    ).toEqual([1, 3])
  })

  it('na captura, o fugitivo está onde o detetive parou', () => {
    expect(
      possible(started(1, 5), fugitiveMoved(1, 'black'), detectiveMoved('d1', 1, 2), {
        type: 'GameEnded',
        winner: 'detectives',
        reason: 'captured',
      }),
    ).toEqual([2])
  })
})

describe('Posições possíveis do fugitivo: um lance a partir de um conjunto conhecido', () => {
  it('expande pelas conexões do bilhete e tira as estações ocupadas por detetives', () => {
    const known = [stationId(1), stationId(3)]

    expect(nextPossibleLocations(graph, known, 'taxi', new Set())).toEqual([2])
    expect(nextPossibleLocations(graph, known, 'black', new Set([stationId(6)]))).toEqual([2, 4])
  })
})
