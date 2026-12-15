import { mkdir } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { copyTinyCity, tempMapsDir } from '../testing/temp-maps'
import { REPO_MAPS_DIR } from './catalog'
import { runCheck } from './cli'

let maps: Awaited<ReturnType<typeof tempMapsDir>>
beforeEach(async () => {
  maps = await tempMapsDir()
})
afterEach(() => maps.cleanup())

async function check(args: string[], options: { cwd?: string; mapsDir?: string } = {}) {
  const lines: string[] = []
  const code = await runCheck(args, {
    cwd: options.cwd ?? maps.dir,
    mapsDir: options.mapsDir ?? maps.dir,
    out: (line) => lines.push(line),
  })
  return { code, output: lines.join('\n') }
}

describe('pnpm map:check', () => {
  it('checa uma cidade pelo id, mostra avisos e métricas e sai com 0 quando não há erros', async () => {
    await copyTinyCity(maps.dir, 'nova-cidade')

    const { code, output } = await check(['nova-cidade'])

    expect(code).toBe(0)
    expect(output).toContain('✔ nova-cidade: 0 erros, 2 avisos')
    expect(output).toContain('aviso [dead-end] Becos sem saída (um vizinho só): 24.')
    expect(output).toContain('24 estações, 48 conexões (taxi 37, bus 8, metro 2, ferry 1)')
    expect(output).toContain('metrô em 13% das estações')
    expect(output).toContain('24 rodadas')
  })

  it('mostra as rodadas próprias e os detetives indicados da cidade (ADR-0010)', async () => {
    await copyTinyCity(maps.dir, 'variante', (map) => ({
      ...map,
      id: 'variante',
      rules: { maxRounds: 20, revealRounds: [3, 8, 13, 18, 20] },
      recommendedDetectives: { min: 3, max: 4 },
    }))

    const { output } = await check(['variante'])

    expect(output).toContain('20 rodadas; indicado para 3–4 detetives')
  })

  it('quando o mapa foi feito para um número só de detetives, mostra esse número', async () => {
    await copyTinyCity(maps.dir, 'variante', (map) => ({
      ...map,
      id: 'variante',
      recommendedDetectives: { min: 5, max: 5 },
    }))

    const { output } = await check(['variante'])

    expect(output).toContain('24 rodadas; indicado para 5 detetives')
  })

  it('acha os mapas de teste pelo id, como o tiny-city', async () => {
    expect((await check(['tiny-city'], { mapsDir: REPO_MAPS_DIR })).code).toBe(0)
  })

  it('aceita o caminho de uma pasta, relativo a onde o comando foi chamado', async () => {
    const dir = await copyTinyCity(maps.dir, 'por-caminho')

    const { code, output } = await check([`./${relative(maps.dir, dir)}`])

    expect(code).toBe(0)
    expect(output).toContain('✔ por-caminho')
  })

  it('sai com 1 e lista os erros quando o mapa é inválido', async () => {
    await copyTinyCity(maps.dir, 'quebrada', (map) => ({
      ...map,
      id: 'quebrada',
      startStations: [],
    }))

    const { code, output } = await check(['quebrada'])

    expect(code).toBe(1)
    expect(output).toContain('✘ quebrada: 1 erro')
    expect(output).toContain('erro [too-few-start-stations]')
  })

  it('uma cidade que não existe é erro', async () => {
    const { code, output } = await check(['atlantida'])

    expect(code).toBe(1)
    expect(output).toContain('erro [file-missing]')
  })

  it('--all checa todas as cidades, inclusive as de teste', async () => {
    await copyTinyCity(maps.dir, 'alfa')
    await mkdir(join(maps.dir, '__fixtures__'))
    await copyTinyCity(join(maps.dir, '__fixtures__'), 'beta')

    const { code, output } = await check(['--all'])

    expect(code).toBe(0)
    expect(output).toContain('✔ alfa')
    expect(output).toContain('✔ beta')
  })

  it('sem argumentos, mostra como usar e sai com 2', async () => {
    const { code, output } = await check([])

    expect(code).toBe(2)
    expect(output).toContain('Uso: pnpm map:check')
  })
})
