import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

// Acessibilidade (Fase 6a): a auditoria automática do axe nas telas principais, e uma partida
// jogada só pelo teclado, com a lista de lances possíveis e a janela de bilhetes.

/** As violações graves ou críticas da página, como `regra: quantos elementos`. */
async function seriousViolations(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).analyze()
  return violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => `${violation.id}: ${String(violation.nodes.length)}`)
}

test('a tela inicial, o lobby e a partida passam na auditoria do axe', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Foragido' })).toBeVisible()
  expect(await seriousViolations(page)).toEqual([])

  const create = page.getByRole('form', { name: 'Criar sala' })
  await create.getByLabel('Seu apelido').fill('Ana')
  await create.getByRole('button', { name: 'Criar sala' }).click()
  await expect(page.getByTestId('lobby')).toBeVisible()
  expect(await seriousViolations(page)).toEqual([])

  await page.goto('/')
  await page.getByRole('button', { name: 'Contra o bot fugitivo' }).click()
  await expect(page.getByTestId('log-round-1')).not.toContainText('—')
  expect(await seriousViolations(page)).toEqual([])
})

test('dá para jogar só pelo teclado, pela lista de lances possíveis', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Contra o bot fugitivo' }).click()
  await expect(page.getByTestId('turn')).toContainText('Sua vez: Detetive')

  const moves = page.getByRole('list', { name: 'Lances possíveis' })
  const first = moves.getByRole('button').first()
  await first.focus()
  await page.keyboard.press('Enter')
  const picker = page.getByRole('dialog', { name: 'Escolha o bilhete' })
  await expect(picker.locator('[data-ticket]').first()).toBeFocused()

  await page.keyboard.press('Escape')
  await expect(picker).toBeHidden()
  await expect(first).toBeFocused()

  await page.keyboard.press('Enter')
  await page.keyboard.press('Enter')
  await expect(picker).toBeHidden()
  await expect(page.getByTestId('turn')).not.toContainText('Detetive 1')
})
