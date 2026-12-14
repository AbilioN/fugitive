import {
  configureVueProject,
  defineConfigWithVueTs,
  vueTsConfigs,
} from '@vue/eslint-config-typescript'
import prettier from 'eslint-config-prettier/flat'
import pluginVue from 'eslint-plugin-vue'
import { globalIgnores } from 'eslint/config'
import globals from 'globals'

configureVueProject({ scriptLangs: ['ts'], rootDir: import.meta.dirname })

/** Testes e utilitários de teste podem importar frameworks de teste (vitest, fast-check…). */
const TEST_FILES = ['**/*.test.ts', '**/testing/**']

/**
 * Fronteiras da arquitetura hexagonal (ADR-0001). Só são permitidos imports relativos
 * e os especificadores listados em `allowed`.
 */
function onlyImports(allowed, message) {
  const alternatives = ['\\.{1,2}/', ...allowed.map((name) => `${name.replace('/', '\\/')}$`)]
  return ['error', { patterns: [{ regex: `^(?!(${alternatives.join('|')}))`, message }] }]
}

export default defineConfigWithVueTs(
  globalIgnores(['**/dist/**', '**/coverage/**', '**/node_modules/**']),

  pluginVue.configs['flat/recommended'],
  vueTsConfigs.strictTypeChecked,
  vueTsConfigs.stylisticTypeChecked,

  {
    name: 'foragido/globals',
    languageOptions: { globals: { ...globals.node } },
  },
  {
    name: 'foragido/rules',
    rules: {
      // Conflita com no-non-null-assertion (strict): esta pede `!`, aquela proíbe.
      // Mantemos a proibição do `!` e permitimos `as T` explícito quando o tipo é garantido.
      '@typescript-eslint/non-nullable-type-assertion-style': 'off',
      // Números em template string são seguros e comuns nas mensagens (ex.: "estação 5").
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },
  {
    name: 'foragido/web-globals',
    files: ['apps/web/src/**'],
    languageOptions: { globals: { ...globals.browser } },
  },

  {
    name: 'foragido/boundaries/domain',
    files: ['packages/domain/src/**/*.ts'],
    ignores: TEST_FILES,
    rules: {
      '@typescript-eslint/no-restricted-imports': onlyImports(
        [],
        'O domain é puro: sem frameworks, I/O, relógio nem outros pacotes (ADR-0001).',
      ),
    },
  },
  {
    name: 'foragido/boundaries/application',
    files: ['packages/application/src/**/*.ts'],
    ignores: TEST_FILES,
    rules: {
      '@typescript-eslint/no-restricted-imports': onlyImports(
        ['@foragido/domain', '@foragido/bots'],
        'A aplicação depende só de @foragido/domain e @foragido/bots; I/O entra por ports (ADR-0001 e ADR-0008).',
      ),
    },
  },
  {
    name: 'foragido/boundaries/contracts',
    files: ['packages/contracts/src/**/*.ts'],
    ignores: TEST_FILES,
    rules: {
      '@typescript-eslint/no-restricted-imports': onlyImports(
        ['zod'],
        'Os contratos do protocolo dependem só de zod (ADR-0001).',
      ),
    },
  },
  {
    name: 'foragido/boundaries/map-tools',
    files: ['packages/map-tools/src/**/*.ts'],
    ignores: [...TEST_FILES, 'packages/map-tools/src/node/**'],
    rules: {
      '@typescript-eslint/no-restricted-imports': onlyImports(
        ['@foragido/domain', 'zod'],
        'A entrada pura do map-tools roda no navegador (editor): sem node:, só domain e zod (ADR-0004).',
      ),
    },
  },
  {
    name: 'foragido/boundaries/map-tools-node',
    files: ['packages/map-tools/src/node/**/*.ts'],
    ignores: TEST_FILES,
    rules: {
      '@typescript-eslint/no-restricted-imports': onlyImports(
        ['@foragido/domain', 'zod', 'node:[a-z_/]+'],
        'A entrada Node do map-tools usa só domain, zod e módulos node: (ADR-0004).',
      ),
    },
  },
  {
    name: 'foragido/boundaries/bots',
    files: ['packages/bots/src/**/*.ts'],
    ignores: [...TEST_FILES, 'packages/bots/src/node/**'],
    rules: {
      '@typescript-eslint/no-restricted-imports': onlyImports(
        ['@foragido/domain'],
        'Os bots são puros: só @foragido/domain e aleatoriedade injetada (ADR-0008).',
      ),
    },
  },
  {
    name: 'foragido/boundaries/bots-node',
    files: ['packages/bots/src/node/**/*.ts'],
    ignores: TEST_FILES,
    rules: {
      '@typescript-eslint/no-restricted-imports': onlyImports(
        [
          '@foragido/domain',
          '@foragido/bots',
          '@foragido/map-tools',
          '@foragido/map-tools/node',
          'node:[a-z_/]+',
        ],
        'O simulador usa os bots, o domain, o map-tools e módulos node: (ADR-0008).',
      ),
    },
  },
  {
    name: 'foragido/boundaries/web',
    files: ['apps/web/src/**'],
    rules: {
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: '@foragido/map-tools/node',
              message: 'O navegador só usa a entrada pura do map-tools (ADR-0004).',
            },
            {
              name: '@foragido/application',
              message:
                'A aplicação é lógica de servidor; o cliente fala com ela pelo protocolo (ADR-0007).',
            },
          ],
        },
      ],
    },
  },

  prettier,
)
