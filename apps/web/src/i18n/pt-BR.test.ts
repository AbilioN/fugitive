import { ERROR_CODES } from '@foragido/contracts'
import { describe, expect, it } from 'vitest'
import {
  BOT_DIFFICULTY_LABELS,
  botBadge,
  endMessage,
  errorMessage,
  pieceLabel,
  possibleCount,
  replayMoveText,
  formatClock,
  TICKET_LABELS,
  turnSecondsLabel,
} from './pt-BR'

describe('Textos da interface (pt-BR)', () => {
  it('o relógio da vez mostra minutos e segundos, arredondando para cima', () => {
    expect(formatClock(60_000)).toBe('1:00')
    expect(formatClock(42_000)).toBe('0:42')
    expect(formatClock(41_001)).toBe('0:42')
    expect(formatClock(5_000)).toBe('0:05')
    expect(formatClock(0)).toBe('0:00')
    expect(formatClock(120_000)).toBe('2:00')
  })

  it('o tempo por vez tem um rótulo para cada escolha', () => {
    expect(turnSecondsLabel(0)).toBe('Sem limite')
    expect(turnSecondsLabel(30)).toBe('30 s')
    expect(turnSecondsLabel(120)).toBe('120 s')
  })

  it('cada lance do replay diz quem andou, com que bilhete, de onde e para onde', () => {
    expect(replayMoveText({ round: 2, piece: 'fugitive', from: 1, to: 2, ticket: 'black' })).toBe(
      'Fugitivo: Preto, de 1 para 2',
    )
    expect(replayMoveText({ round: 2, piece: 'police-1', from: 8, to: 9, ticket: 'bus' })).toBe(
      'Policial 1: Ônibus, de 8 para 9',
    )
  })

  it('a contagem do assistente de dedução fala com cada papel, no singular e no plural', () => {
    expect(possibleCount(1, 'detective')).toBe('Pode estar em 1 estação')
    expect(possibleCount(7, 'detective')).toBe('Pode estar em 7 estações')
    expect(possibleCount(1, 'fugitive')).toBe('Para os detetives, você pode estar em 1 estação')
    expect(possibleCount(4, 'fugitive')).toBe('Para os detetives, você pode estar em 4 estações')
  })

  it('todo código de erro do contrato tem uma mensagem para o jogador', () => {
    for (const code of ERROR_CODES) {
      expect(errorMessage({ code }), code).not.toBe('')
      expect(errorMessage({ code }), code).not.toContain(code)
    }
    expect(errorMessage({ code: 'network' })).toMatch(/conexão/i)
    expect(errorMessage({ code: 'bad-response' })).not.toBe('')
  })

  it('o detalhe de um erro deixa a mensagem mais precisa', () => {
    expect(errorMessage({ code: 'illegal-move', detail: 'station-occupied' })).toMatch(/ocupada/)
    expect(errorMessage({ code: 'not-ready', detail: 'no-fugitive' })).toMatch(/fugitivo/)
    expect(errorMessage({ code: 'role-unavailable', detail: 'fugitive' })).toMatch(/fugitivo/)
    expect(errorMessage({ code: 'illegal-move', detail: 'desconhecido' })).toBe(
      errorMessage({ code: 'illegal-move' }),
    )
  })

  it('as peças perseguidoras têm nome e número', () => {
    expect(pieceLabel('detective-1')).toBe('Detetive 1')
    expect(pieceLabel('police-2')).toBe('Policial 2')
    expect(pieceLabel('outra')).toBe('outra')
  })

  it('as dificuldades dos bots têm nome, e o selo do bot diz a dificuldade', () => {
    expect(BOT_DIFFICULTY_LABELS).toEqual({ easy: 'Fácil', medium: 'Médio', hard: 'Difícil' })
    expect(botBadge('hard')).toBe('bot · difícil')
    expect(botBadge('easy')).toBe('bot · fácil')
  })

  it('os bilhetes têm nome', () => {
    expect(TICKET_LABELS).toEqual({ taxi: 'Táxi', bus: 'Ônibus', metro: 'Metrô', black: 'Preto' })
  })

  it('o fim de jogo diz quem venceu e por quê', () => {
    expect(endMessage({ winner: 'detectives', reason: 'captured' })).toEqual({
      title: 'Os detetives venceram',
      reason: 'O fugitivo foi capturado.',
    })
    expect(endMessage({ winner: 'fugitive', reason: 'fugitive-escaped' }).title).toBe(
      'O fugitivo venceu',
    )
  })
})
