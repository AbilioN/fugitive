import { describe, expect, it } from 'vitest'
import { stationId as s } from '../shared/station-id'
import { aGame } from '../testing/game-builder'
import { aGraph } from '../testing/graph-builder'
import { createWallet, unlimitedWallet } from '../tickets/ticket-wallet'
import { legalMoves, reachableMoves, validateMove, type Actor, type Mover } from './legal-moves'

const FUGITIVE: Actor = { role: 'fugitive' }
const detective = (id: string): Actor => ({ role: 'detective', id })
const illegal = (reason: string) => ({ ok: false, error: { type: 'IllegalMove', reason } })

// 1 —táxi— 2, 1 —ônibus— 3, 1 —metrô— 4, 1 —balsa— 5, 2 —táxi— 6
const graph = aGraph()
  .withTaxi(1, 2)
  .withBus(1, 3)
  .withMetro(1, 4)
  .withFerry(1, 5)
  .withTaxi(2, 6)
  .build()

describe('Movimentos legais do fugitivo', () => {
  it('há um movimento por conexão que parte da estação atual, pagando o bilhete do transporte', () => {
    const state = aGame()
      .withFugitiveAt(1)
      .withDetectivesAt(6, 7)
      .withFugitiveTickets({ taxi: 1, bus: 1, metro: 1 })
      .build()

    expect(legalMoves(graph, state, FUGITIVE)).toEqual([
      { to: 2, ticket: 'taxi' },
      { to: 3, ticket: 'bus' },
      { to: 4, ticket: 'metro' },
    ])
  })

  it('com bilhete preto, qualquer conexão também pode ser feita com ele, inclusive a especial', () => {
    const state = aGame()
      .withFugitiveAt(1)
      .withDetectivesAt(6, 7)
      .withFugitiveTickets({ black: 1 })
      .build()

    expect(legalMoves(graph, state, FUGITIVE)).toEqual([
      { to: 2, ticket: 'black' },
      { to: 3, ticket: 'black' },
      { to: 4, ticket: 'black' },
      { to: 5, ticket: 'black' },
    ])
  })

  it('não oferece estações ocupadas por detetives', () => {
    const state = aGame().withFugitiveAt(1).withDetectivesAt(2, 3).build()

    expect(legalMoves(graph, state, FUGITIVE).map((move) => move.to)).not.toContain(2)
    expect(legalMoves(graph, state, FUGITIVE).map((move) => move.to)).not.toContain(3)
  })

  it('não repete o bilhete preto quando há duas conexões até o mesmo destino', () => {
    const doubleLink = aGraph().withTaxi(1, 2).withBus(1, 2).build()
    const state = aGame()
      .withFugitiveAt(1)
      .withDetectivesAt(8, 9)
      .withFugitiveTickets({ taxi: 1, bus: 1, black: 1 })
      .build()

    expect(legalMoves(doubleLink, state, FUGITIVE)).toEqual([
      { to: 2, ticket: 'taxi' },
      { to: 2, ticket: 'black' },
      { to: 2, ticket: 'bus' },
    ])
  })
})

describe('Movimentos legais de um detetive', () => {
  it('só usa conexões cujo bilhete ele possui', () => {
    const state = aGame()
      .withFugitiveAt(6)
      .withDetectivesAt(1, 7)
      .withDetectiveTickets('d1', { bus: 2 })
      .onDetectivesTurn()
      .build()

    expect(legalMoves(graph, state, detective('d1'))).toEqual([{ to: 3, ticket: 'bus' }])
  })

  it('nunca usa bilhete preto nem o transporte especial', () => {
    const state = aGame().withFugitiveAt(6).withDetectivesAt(1, 7).onDetectivesTurn().build()

    const moves = legalMoves(graph, state, detective('d1'))

    expect(moves.map((move) => move.ticket)).not.toContain('black')
    expect(moves.map((move) => move.to)).not.toContain(5)
  })

  it('não para em estação ocupada por outro detetive', () => {
    const state = aGame().withFugitiveAt(6).withDetectivesAt(1, 2).onDetectivesTurn().build()

    expect(legalMoves(graph, state, detective('d1')).map((move) => move.to)).toEqual([3, 4])
  })

  it('pode ir para a estação do fugitivo (é assim que ele captura)', () => {
    const state = aGame().withFugitiveAt(2).withDetectivesAt(1, 7).onDetectivesTurn().build()

    expect(legalMoves(graph, state, detective('d1'))).toContainEqual({ to: 2, ticket: 'taxi' })
  })

  it('sem bilhetes, não tem nenhum movimento', () => {
    const state = aGame()
      .withFugitiveAt(6)
      .withDetectivesAt(1, 7)
      .withDetectiveTickets('d1', {})
      .onDetectivesTurn()
      .build()

    expect(legalMoves(graph, state, detective('d1'))).toEqual([])
  })

  it('detetive desconhecido não tem movimentos', () => {
    const state = aGame().withFugitiveAt(6).withDetectivesAt(1, 7).build()

    expect(legalMoves(graph, state, detective('x9'))).toEqual([])
  })
})

describe('Validação de um movimento', () => {
  const state = aGame()
    .withFugitiveAt(1)
    .withDetectivesAt(2, 6)
    .withFugitiveTickets({ bus: 1 })
    .build()

  it('aceita um movimento legal', () => {
    expect(validateMove(graph, state, FUGITIVE, { to: s(3), ticket: 'bus' })).toEqual({
      ok: true,
      value: undefined,
    })
  })

  it('o movimento percorre exatamente uma conexão a partir da estação atual', () => {
    expect(validateMove(graph, state, FUGITIVE, { to: s(6), ticket: 'taxi' })).toEqual(
      illegal('no-connection'),
    )
  })

  it('o bilhete tem de ser do transporte da conexão', () => {
    expect(validateMove(graph, state, FUGITIVE, { to: s(3), ticket: 'taxi' })).toEqual(
      illegal('wrong-ticket'),
    )
  })

  it('o transporte especial exige bilhete preto', () => {
    expect(validateMove(graph, state, FUGITIVE, { to: s(5), ticket: 'bus' })).toEqual(
      illegal('wrong-ticket'),
    )
  })

  it('o fugitivo não pode entrar numa estação ocupada por detetive', () => {
    const withTaxi = aGame().withFugitiveAt(1).withDetectivesAt(2, 6).build()

    expect(validateMove(graph, withTaxi, FUGITIVE, { to: s(2), ticket: 'taxi' })).toEqual(
      illegal('station-occupied'),
    )
  })

  it('é preciso ter o bilhete', () => {
    expect(validateMove(graph, state, FUGITIVE, { to: s(4), ticket: 'metro' })).toEqual(
      illegal('no-ticket'),
    )
  })

  it('um detetive que não está na partida não tem lance válido', () => {
    expect(validateMove(graph, state, detective('x9'), { to: s(2), ticket: 'taxi' })).toEqual(
      illegal('no-connection'),
    )
  })

  it('detetive não pode usar bilhete preto', () => {
    const detectivesTurn = aGame()
      .withFugitiveAt(6)
      .withDetectivesAt(1, 7)
      .onDetectivesTurn()
      .build()

    expect(
      validateMove(graph, detectivesTurn, detective('d1'), { to: s(2), ticket: 'black' }),
    ).toEqual(illegal('wrong-ticket'))
  })
})

describe('Prévia de lances de uma peça avulsa (sem a partida inteira)', () => {
  const blockedNone = new Set<ReturnType<typeof s>>()

  it('segue as mesmas regras: só conexões cujo bilhete a peça tem, sem as estações bloqueadas', () => {
    const mover: Mover = {
      station: s(1),
      wallet: createWallet({ taxi: 1, bus: 1 }),
      isFugitive: false,
      blocked: new Set([s(3)]),
    }

    expect(reachableMoves(graph, mover)).toEqual([{ to: 2, ticket: 'taxi' }])
  })

  it('o fugitivo com bilhete preto alcança também a conexão especial', () => {
    const mover: Mover = {
      station: s(1),
      wallet: createWallet({ black: 1 }),
      isFugitive: true,
      blocked: blockedNone,
    }

    expect(reachableMoves(graph, mover).map((move) => move.to)).toEqual([2, 3, 4, 5])
  })

  it('um policial, com bilhetes ilimitados, alcança todas as conexões comuns', () => {
    const mover: Mover = {
      station: s(1),
      wallet: unlimitedWallet(),
      isFugitive: false,
      blocked: blockedNone,
    }

    expect(reachableMoves(graph, mover)).toEqual([
      { to: 2, ticket: 'taxi' },
      { to: 3, ticket: 'bus' },
      { to: 4, ticket: 'metro' },
    ])
  })

  it('dá os mesmos lances que a partida dá à peça correspondente', () => {
    const state = aGame()
      .withFugitiveAt(1)
      .withDetectivesAt(2, 6)
      .withFugitiveTickets({ taxi: 1, bus: 1, black: 1 })
      .build()

    expect(
      reachableMoves(graph, {
        station: s(1),
        wallet: state.fugitive.wallet,
        isFugitive: true,
        blocked: new Set([s(2), s(6)]),
      }),
    ).toEqual(legalMoves(graph, state, FUGITIVE))
  })
})
