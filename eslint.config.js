import js from '@eslint/js';
import globals from 'globals';
import playwright from 'eslint-plugin-playwright';
import tseslint from 'typescript-eslint';
import vitest from '@vitest/eslint-plugin';

export default tseslint.config(
  { ignores: ['saida/**', 'node_modules/**', 'test-results/**', 'docs/**', '.superpowers/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.mjs', 'scripts/**'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['src/principal/**', 'src/preload/**', '*.ts', 'testes/**'],
    languageOptions: { globals: { ...globals.node, __MIMIC_TESTE__: 'readonly', __MIMIC_DEV__: 'readonly' } },
  },
  {
    files: ['src/interface/**'],
    languageOptions: { globals: { ...globals.browser, __MIMIC_TESTE__: 'readonly', __MIMIC_DEV__: 'readonly' } },
  },
  {
    // Só os módulos de arquivos e de dados importam fs (D-050); testes e scripts ficam de fora.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/principal/arquivos/**', 'src/principal/dados/**', 'src/**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['fs', 'node:fs', 'fs/*', 'node:fs/*'], message: 'Só src/principal/arquivos/ e src/principal/dados/ podem importar fs.' },
          ],
        },
      ],
    },
  },
  {
    files: ['src/**/*.test.ts', 'testes/integracao/**/*.ts', 'testes/meta/**/*.ts', 'testes/artefato-diario/**/*.ts'],
    plugins: { vitest },
    rules: { 'vitest/expect-expect': 'error' },
  },
  {
    // A matriz de canais confere as respostas num auxiliar (`falhou`), que também conta como asserção.
    files: ['testes/integracao/canais/**/*.ts'],
    plugins: { vitest },
    rules: { 'vitest/expect-expect': ['error', { assertFunctionNames: ['expect', 'falhou'] }] },
  },
  {
    files: ['testes/e2e/**/*.ts', 'testes/desempenho/**/*.ts'],
    ...playwright.configs['flat/recommended'],
    rules: { ...playwright.configs['flat/recommended'].rules, 'playwright/expect-expect': 'error' },
  },
);
