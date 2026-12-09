import { describe, expect, it } from 'vitest'
import { canRedo, canUndo, createHistory, record, redo, undo } from './history'

describe('Editor de mapas: desfazer e refazer', () => {
  it('desfaz e refaz as alterações, na ordem', () => {
    const history = record(record(createHistory('a'), 'b'), 'c')

    expect(undo(history).present).toBe('b')
    expect(undo(undo(history)).present).toBe('a')
    expect(redo(undo(undo(history))).present).toBe('b')
  })

  it('uma alteração nova descarta o que podia ser refeito', () => {
    const history = record(undo(record(createHistory('a'), 'b')), 'c')

    expect(history.present).toBe('c')
    expect(canRedo(history)).toBe(false)
    expect(undo(history).present).toBe('a')
  })

  it('sem nada para desfazer ou refazer, o histórico não muda', () => {
    const history = createHistory('a')

    expect(canUndo(history)).toBe(false)
    expect(canRedo(history)).toBe(false)
    expect(undo(history)).toBe(history)
    expect(redo(history)).toBe(history)
  })

  it('registrar o mesmo estado não cria um passo', () => {
    const history = createHistory('a')

    expect(record(history, 'a')).toBe(history)
  })

  it('guarda um número limitado de passos', () => {
    let history = createHistory(0)
    for (let step = 1; step <= 5; step++) history = record(history, step, 3)

    expect(history.past).toEqual([2, 3, 4])
  })
})
