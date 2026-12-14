import { describe, expect, it } from 'vitest'
import { keyedLock } from './keyed-lock'

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

describe('Trava por chave (uma sala de cada vez)', () => {
  it('tarefas da mesma chave rodam uma depois da outra, na ordem de chegada', async () => {
    const lock = keyedLock()
    const log: string[] = []
    const task = (name: string) => async () => {
      log.push(`${name}:início`)
      await tick()
      log.push(`${name}:fim`)
      return name
    }

    const results = await Promise.all([lock.run('sala', task('a')), lock.run('sala', task('b'))])

    expect(results).toEqual(['a', 'b'])
    expect(log).toEqual(['a:início', 'a:fim', 'b:início', 'b:fim'])
  })

  it('chaves diferentes não esperam uma pela outra', async () => {
    const lock = keyedLock()
    const log: string[] = []
    const task = (name: string) => async () => {
      log.push(`${name}:início`)
      await tick()
      log.push(`${name}:fim`)
    }

    await Promise.all([lock.run('sala-1', task('a')), lock.run('sala-2', task('b'))])

    expect(log.slice(0, 2)).toEqual(['a:início', 'b:início'])
  })

  it('uma tarefa que falha não trava as seguintes', async () => {
    const lock = keyedLock()
    const failing = lock.run('sala', () => Promise.reject(new Error('falhou')))
    const next = lock.run('sala', () => Promise.resolve('seguiu'))

    await expect(failing).rejects.toThrow('falhou')
    await expect(next).resolves.toBe('seguiu')
  })
})
