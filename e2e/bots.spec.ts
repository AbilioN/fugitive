import { expect, test } from '@playwright/test'

// Contra bots (Fase 5, ADR-0008): a partida rápida põe um bot no papel de fugitivo, e esta aba
// joga com os detetives. O bot joga sozinho a cada rodada, e a partida segue até a primeira
// aparição. Os detetives não sabem onde o bot está: se uma captura acontecer antes, por acaso, a
// partida termina com a vitória deles, e isso também prova que o bot jogou.
test('contra o bot fugitivo, os detetives jogam até a primeira aparição', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Contra o bot fugitivo' }).click()
  await expect(page).toHaveURL(/\/sala\/[A-Z2-9]{6}$/)

  // O bot joga primeiro, sozinho: a rodada 1 do diário ganha o bilhete dele.
  await expect(page.getByTestId('log-round-1')).not.toContainText('—')
  await expect(page.getByTestId('fugitive-marker')).toHaveCount(0)

  const turn = page.getByTestId('turn')
  const myTurn = turn.filter({ hasText: 'Sua vez: Detetive' })
  const reveal = page.getByTestId('reveal-marker')
  const over = page.getByTestId('game-over')

  for (let moves = 0; moves < 12; moves++) {
    await expect(myTurn.or(reveal).or(over).first()).toBeVisible()
    if ((await reveal.isVisible()) || (await over.isVisible())) break
    const before = await turn.textContent()
    await page.locator('[data-reachable="true"]').first().click()
    await page
      .getByRole('dialog', { name: 'Escolha o bilhete' })
      .locator('[data-ticket]')
      .first()
      .click()
    await expect(turn).not.toHaveText(before ?? '')
  }

  if (await over.isVisible()) {
    await expect(over).toContainText('detetives')
    return
  }
  const station = await reveal.getAttribute('data-station')
  expect(station).not.toBeNull()
  await expect(page.getByTestId('log-round-3')).toContainText(station ?? '')
})
