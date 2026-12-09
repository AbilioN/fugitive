import { defineConfig } from 'tsup'

export default defineConfig({
  entry: ['src/main.ts'],
  format: ['esm'],
  platform: 'node',
  target: 'node22',
  clean: true,
  // Os pacotes do workspace são publicados como TS-fonte (ADR-0002), então entram no bundle.
  noExternal: [/^@foragido\//],
})
