import { expect, test } from '@playwright/test'

// Partida rápida (só em desenvolvimento): um clique cria a sala, põe a Ana nos detetives nesta
// aba e a Bia de fugitivo numa aba nova, e a partida já começa.
test('a partida rápida começa a partida, com o fugitivo numa aba nova', async ({
  page,
  context,
}) => {
  await page.goto('/')

  const opened = context.waitForEvent('page')
  await page.getByRole('button', { name: 'Partida rápida' }).click()
  const fugitive = await opened

  await expect(fugitive).toHaveURL(/\/sala\/[A-Z2-9]{6}$/)
  await expect(fugitive.getByTestId('turn')).toContainText('Sua vez')
  await expect(fugitive.getByTestId('fugitive-marker')).toBeVisible()

  await expect(page).toHaveURL(/\/sala\/[A-Z2-9]{6}$/)
  await expect(page.getByTestId('turn')).toContainText('Vez do fugitivo')
  await expect(page.getByTestId('fugitive-marker')).toHaveCount(0)
  expect(new URL(fugitive.url()).pathname).toBe(new URL(page.url()).pathname)
})
