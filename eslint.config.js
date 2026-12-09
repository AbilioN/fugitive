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
        ['@foragido/domain'],
        'A camada de aplicação depende só de @foragido/domain; I/O entra por ports (ADR-0001).',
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

  prettier,
)
