import { expect, test, type Page } from '@playwright/test'

// Fluxo feliz da Fase 4: criar a sala, entrar pelo link de convite numa segunda aba e jogar até
// a primeira aparição do fugitivo (rodada 3). Cada aba é um jogador (sessão por aba, ADR-0007).

/** As estações acesas para o lance da vez. */
async function reachable(page: Page): Promise<number[]> {
  const stations = page.locator('[data-reachable="true"]')
  await expect(stations.first()).toBeVisible()
  return stations.evaluateAll((elements) =>
    elements.map((element) => Number(element.getAttribute('data-station'))),
  )
}

/** Joga a vez anunciada: toca numa estação acesa (evitando `avoid`) e escolhe o bilhete. */
async function playTurn(page: Page, announcement: string, avoid?: number): Promise<number> {
  await expect(page.getByTestId('turn')).toContainText(announcement)
  const options = await reachable(page)
  const target = options.find((station) => station !== avoid) ?? options[0]
  if (target === undefined) throw new Error('nenhuma estação acesa')
  await page.getByTestId(`station-${target}`).click()
  const menu = page.getByRole('dialog', { name: 'Escolha o bilhete' })
  await menu.locator('[data-ticket]').first().click()
  await expect(menu).toBeHidden()
  return target
}

async function fugitiveStation(page: Page): Promise<number> {
  return Number(await page.getByTestId('fugitive-marker').getAttribute('data-station'))
}

test('dois jogadores criam a sala, jogam e os detetives veem a primeira aparição', async ({
  context,
}) => {
  const ana = await context.newPage()
  await ana.goto('/')
  const create = ana.getByRole('form', { name: 'Criar sala' })
  await create.getByLabel('Seu apelido').fill('Ana')
  // O mapa acompanha o número de detetives: escolhido depois, à mão, ele fica.
  await create.getByLabel('Detetives', { exact: true }).fill('2')
  await create.getByLabel('Mapa').selectOption('rio-de-janeiro')
  await create.getByRole('button', { name: 'Criar sala' }).click()

  await expect(ana).toHaveURL(/\/sala\/[A-Z2-9]{6}$/)
  await ana.getByRole('button', { name: 'Detetive' }).click()
  const invite = await ana.getByTestId('invite-link').inputValue()

  const bia = await context.newPage()
  await bia.goto(invite)
  const join = bia.getByRole('form', { name: 'Entrar na sala' })
  await join.getByLabel('Seu apelido').fill('Bia')
  await join.getByRole('button', { name: 'Entrar na sala' }).click()
  await bia.getByRole('button', { name: 'Fugitivo' }).click()

  await expect(
    ana.getByTestId('players').getByRole('listitem').filter({ hasText: 'Bia' }),
  ).toContainText('Fugitivo')
  await ana.getByRole('button', { name: 'Iniciar partida' }).click()

  for (let round = 1; round <= 2; round++) {
    await playTurn(bia, 'Sua vez')
    await expect(ana.getByTestId('fugitive-marker')).toHaveCount(0)
    await expect(ana.getByTestId('reveal-marker')).toHaveCount(0)
    const hidden = await fugitiveStation(bia)
    await playTurn(ana, 'Sua vez: Detetive 1', hidden)
    await playTurn(ana, 'Sua vez: Detetive 2', hidden)
  }

  const revealed = await playTurn(bia, 'Sua vez')
  expect(await fugitiveStation(bia)).toBe(revealed)

  const marker = ana.getByTestId('reveal-marker')
  await expect(marker).toHaveAttribute('data-station', String(revealed))
  await expect(ana.getByTestId('log-round-3')).toContainText(String(revealed))
  await expect(ana.getByTestId('fugitive-marker')).toHaveCount(0)
})
