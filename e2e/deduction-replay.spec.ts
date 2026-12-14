import { expect, test } from '@playwright/test'

// Fase 6a (ADR-0009): o assistente de dedução mostra aos detetives onde o fugitivo pode estar, e
// o replay do fim de jogo refaz a partida lance a lance.

test('contra o bot fugitivo, os detetives veem onde ele pode estar', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Contra o bot fugitivo' }).click()
  await expect(page.getByTestId('log-round-1')).not.toContainText('—')

  const count = page.getByTestId('possible-count')
  await expect(count).toContainText(/Pode estar em \d+ estaç/)
  const halos = page.locator('[data-possible="true"]')
  expect(await halos.count()).toBeGreaterThan(0)

  await page.getByRole('button', { name: 'Ocultar as posições possíveis' }).click()
  await expect(halos).toHaveCount(0)
  await page.getByRole('button', { name: 'Mostrar as posições possíveis' }).click()
  expect(await halos.count()).toBeGreaterThan(0)
})

test('no fim da partida, o replay refaz os lances um a um', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/')
  await page.getByRole('button', { name: 'Contra bots detetives' }).click()
  await expect(page).toHaveURL(/\/sala\/[A-Z2-9]{6}$/)

  const turn = page.getByTestId('turn')
  const myTurn = turn.filter({ hasText: 'Sua vez' })
  const over = page.getByTestId('game-over')
  // O fugitivo joga o primeiro lance da lista e o primeiro bilhete (o preto só vem primeiro quando
  // é o único: a barca), até a partida acabar.
  for (let moves = 0; moves < 30; moves++) {
    await expect(myTurn.or(over).first()).toBeVisible({ timeout: 15_000 })
    if (await over.isVisible()) break
    const before = await page.getByTestId('fugitive-marker').getAttribute('data-station')
    await page.getByRole('list', { name: 'Lances possíveis' }).getByRole('button').first().click()
    const picker = page.getByRole('dialog', { name: 'Escolha o bilhete' })
    await picker.locator('[data-ticket]').first().click()
    await expect(page.getByTestId('fugitive-marker')).not.toHaveAttribute(
      'data-station',
      before ?? '',
    )
  }
  await expect(over).toBeVisible()

  await page.getByRole('button', { name: 'Ver replay' }).click()
  const replay = page.getByTestId('replay')
  await expect(replay).toContainText(/Lance 0 de \d+/)
  await replay.getByRole('button', { name: 'Próximo lance' }).click()
  await expect(replay).toContainText(/Lance 1 de \d+/)
  await expect(page.getByTestId('replay-fugitive')).toBeVisible()
})
