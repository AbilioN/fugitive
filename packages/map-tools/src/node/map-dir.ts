import { err, ok, type Result } from '@foragido/domain'
import { access, readFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import {
  issue,
  loadMap,
  validateMap,
  type LoadedMap,
  type MapFile,
  type MapIssue,
  type MapReport,
  type ValidationOptions,
} from '../index'

/** Um pacote de cidade carregado do disco (`maps/<id>/`). */
export interface MapPackage extends LoadedMap {
  readonly dir: string
  /** Caminho absoluto da imagem de fundo. */
  readonly backgroundPath: string
}

/** Lê e valida a pasta de uma cidade: o `map.json` e os arquivos que ele cita. */
export async function readMapDir(
  dir: string,
  options: Partial<ValidationOptions> = {},
): Promise<MapReport> {
  const file = join(dir, 'map.json')
  let text: string
  try {
    text = await readFile(file, 'utf8')
  } catch {
    return failed(issue('file-missing', `Não existe ${file}.`))
  }
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch (error) {
    return failed(issue('invalid-json', `${file} não é um JSON válido: ${String(error)}`))
  }
  const report = validateMap(json, options)
  if (!report.map) return report
  const problems = await packageErrors(dir, report.map)
  if (problems.length === 0) return report
  return { ...report, valid: false, errors: [...report.errors, ...problems] }
}

/** Carrega a pasta de uma cidade para o jogo. Pacotes com erro devolvem o relatório. */
export async function loadMapDir(
  dir: string,
  options: Partial<ValidationOptions> = {},
): Promise<Result<MapPackage, MapReport>> {
  const report = await readMapDir(dir, options)
  const loaded = report.valid ? loadMap(report.map, options) : err(report)
  if (!loaded.ok) return err(report)
  const { map } = loaded.value
  return ok({ ...loaded.value, report, dir, backgroundPath: join(dir, map.background.file) })
}

async function packageErrors(dir: string, map: MapFile): Promise<MapIssue[]> {
  const errors: MapIssue[] = []
  const folder = basename(dir)
  if (map.id !== folder) {
    errors.push(
      issue('id-mismatch', `O id do mapa é "${map.id}", mas a pasta se chama "${folder}".`),
    )
  }
  try {
    await access(join(dir, map.background.file))
  } catch {
    errors.push(
      issue('file-missing', `A imagem de fundo "${map.background.file}" não existe em ${dir}.`),
    )
  }
  return errors
}

function failed(error: MapIssue): MapReport {
  return { valid: false, errors: [error], warnings: [] }
}
