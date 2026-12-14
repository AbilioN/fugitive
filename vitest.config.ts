import { defineConfig } from 'vitest/config'

const atLeast = (pct: number) => ({ lines: pct, functions: pct, branches: pct, statements: pct })

export default defineConfig({
  test: {
    projects: ['packages/*', 'apps/*'],
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**/*.{ts,vue}', 'apps/*/src/**/*.{ts,vue}'],
      exclude: [
        '**/*.test.ts',
        '**/*.d.ts',
        // Utilitários de teste (builders, fixtures): não são código de produção.
        '**/testing/**',
        // Pontos de entrada só fazem a composição; são exercitados no E2E.
        'apps/server/src/main.ts',
        'packages/map-tools/src/node/main.ts',
        'packages/bots/src/node/main.ts',
        'apps/web/src/main.ts',
      ],
      reporter: ['text-summary', 'text', 'html'],
      thresholds: {
        ...atLeast(80),
        'packages/domain/src/**': atLeast(95),
      },
    },
  },
})
