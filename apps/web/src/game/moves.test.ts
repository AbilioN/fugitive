import { describe, expect, it } from 'vitest'
import { tinyCityLoaded } from '../testing/maps'
import { aDetectiveView, aFugitiveView } from '../testing/views'
import { canDoubleMove, moveOptions, myTurn } from './moves'

const city = tinyCityLoaded()
const labels = (options: ReturnType<typeof moveOptions>) =>
  options.map(({ station, tickets }) => ({
    station,
    tickets: tickets.map(
      ({ ticket, transports }) => `${ticket}:${transports.map((t) => t.id).join('+')}`,
    ),
  }))

describe('Prévia dos lances no cliente', () => {
  it('o fugitivo vê as estações vizinhas livres, com o bilhete do transporte e o preto', () => {
    const view = aFugitiveView()

    expect(labels(moveOptions(city, view, { kind: 'fugitive' }))).toEqual([
      { station: 2, tickets: ['taxi:taxi', 'black:taxi'] },
      { station: 3, tickets: ['bus:bus', 'black:bus'] },
      { station: 7, tickets: ['taxi:taxi', 'black:taxi'] },
    ])
  })

  it('a balsa só aparece para o fugitivo, e só com bilhete preto', () => {
    const view = aFugitiveView({
      fugitive: { ...aFugitiveView().fugitive, station: 6 },
    })

    const ferry = moveOptions(city, view, { kind: 'fugitive' }).find((o) => o.station === 20)

    expect(
      ferry?.tickets.map((t) => `${t.ticket}:${t.transports.map((x) => x.id).join('+')}`),
    ).toEqual(['black:ferry'])
  })

  it('o fugitivo não pode entrar numa estação com detetive', () => {
    const view = aFugitiveView({
      pieces: aFugitiveView().pieces.map((piece, index) =>
        index === 0 ? { ...piece, station: 2 } : piece,
      ),
    })

    expect(moveOptions(city, view, { kind: 'fugitive' }).map((o) => o.station)).toEqual([3, 7])
  })

  it('um detetive usa só os bilhetes que tem e não para onde há outro detetive', () => {
    const view = aDetectiveView({
      pieces: aDetectiveView().pieces.map((piece, index) =>
        index === 1 ? { ...piece, station: 8 } : piece,
      ),
    })

    expect(labels(moveOptions(city, view, { kind: 'detective', pieceId: 'detective-1' }))).toEqual([
      { station: 3, tickets: ['taxi:taxi'] },
      { station: 7, tickets: ['bus:bus'] },
      { station: 10, tickets: ['taxi:taxi'] },
      { station: 15, tickets: ['taxi:taxi', 'bus:bus'] },
    ])
  })

  it('um policial, com bilhetes ilimitados, usa qualquer transporte comum', () => {
    const view = aDetectiveView({
      pieces: aDetectiveView().pieces.map((piece, index) =>
        index === 0 ? { ...piece, kind: 'police', id: 'police-1', tickets: 'unlimited' } : piece,
      ),
    })

    expect(moveOptions(city, view, { kind: 'detective', pieceId: 'police-1' })).toHaveLength(5)
  })

  it('na segunda perna do movimento duplo, parte do destino da primeira, já sem o bilhete gasto', () => {
    const view = aFugitiveView({
      fugitive: { ...aFugitiveView().fugitive, tickets: { taxi: 1, bus: 0, metro: 1, black: 0 } },
    })

    const second = moveOptions(city, view, { kind: 'fugitive' }, { to: 2, ticket: 'taxi' })

    expect(labels(second)).toEqual([{ station: 14, tickets: ['metro:metro'] }])
  })

  it('sem a posição do fugitivo (visão de detetive) ou com peça desconhecida, não há prévia', () => {
    expect(moveOptions(city, aDetectiveView(), { kind: 'fugitive' })).toEqual([])
    expect(moveOptions(city, aDetectiveView(), { kind: 'detective', pieceId: 'police-9' })).toEqual(
      [],
    )
  })
})

describe('De quem é a vez, do ponto de vista do jogador', () => {
  it('o fugitivo joga na vez do fugitivo', () => {
    expect(myTurn(aFugitiveView())).toEqual({ kind: 'fugitive' })
    expect(myTurn(aDetectiveView())).toBeNull()
  })

  it('um detetive joga na vez de uma peça que ele controla', () => {
    const turn = { actor: 'detective', pieceId: 'detective-2' } as const

    expect(myTurn(aDetectiveView({ turn }))).toEqual({ kind: 'detective', pieceId: 'detective-2' })
    expect(myTurn(aDetectiveView({ turn, controlledPieces: ['detective-1'] }))).toBeNull()
    expect(myTurn(aFugitiveView({ turn }))).toBeNull()
  })

  it('depois do fim, ninguém joga', () => {
    expect(myTurn(aFugitiveView({ status: 'ended', turn: null }))).toBeNull()
  })
})

describe('Movimento duplo', () => {
  it('está disponível na vez do fugitivo, com cartão e com rodada seguinte', () => {
    expect(canDoubleMove(aFugitiveView())).toBe(true)
  })

  it('não está disponível sem cartão, na última rodada, fora da vez ou para detetives', () => {
    const fugitive = aFugitiveView().fugitive
    expect(canDoubleMove(aFugitiveView({ fugitive: { ...fugitive, doubleMoves: 0 } }))).toBe(false)
    expect(canDoubleMove(aFugitiveView({ round: 24 }))).toBe(false)
    expect(
      canDoubleMove(aFugitiveView({ turn: { actor: 'detective', pieceId: 'detective-1' } })),
    ).toBe(false)
    expect(canDoubleMove(aDetectiveView())).toBe(false)
  })
})
