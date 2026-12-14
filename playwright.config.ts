import { defineConfig, devices } from '@playwright/test'

// E2E do fluxo feliz (ADR-0007). Sobe o servidor e o cliente em portas próprias, para não
// atrapalhar um `pnpm dev` que esteja rodando.
const SERVER_PORT = 4100
const WEB_PORT = 5180
const serverUrl = `http://127.0.0.1:${SERVER_PORT}`

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${WEB_PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'pnpm --filter @foragido/server exec tsx src/main.ts',
      url: `${serverUrl}/health`,
      // Os bots jogam rápido no E2E (ADR-0008); o padrão é 1 s, para as pessoas acompanharem.
      env: { PORT: String(SERVER_PORT), HOST: '127.0.0.1', FORAGIDO_BOT_DELAY_MS: '150' },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `pnpm --filter @foragido/web exec vite --host 127.0.0.1 --port ${WEB_PORT} --strictPort`,
      url: `http://127.0.0.1:${WEB_PORT}`,
      env: { FORAGIDO_SERVER_URL: serverUrl },
      reuseExistingServer: !process.env.CI,
    },
  ],
})
