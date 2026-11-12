import js from '@eslint/js';
import globals from 'globals';
import playwright from 'eslint-plugin-playwright';
import tseslint from 'typescript-eslint';
import vitest from '@vitest/eslint-plugin';
import { ARQUIVOS_DO_CONTRATO } from './scripts/apoio/cerca-de-ipc.mjs';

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
    // Cerca de IPC: só os módulos do contrato (a lista fica em scripts/apoio/cerca-de-ipc.mjs, a mesma do teste meta) falam
    // com o Electron por canal. Qualquer outro canal escaparia da conferência de remetente, do limite, do esquema e do inventário.
    files: ['src/**/*.{ts,tsx}'],
    ignores: [...ARQUIVOS_DO_CONTRATO, 'src/**/*.test.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: "ImportSpecifier[imported.name=/^(ipcMain|ipcRenderer|contextBridge|MessageChannelMain)$/]",
          message: 'Canal de IPC só pelo contrato (src/compartilhado/canais.ts). Os módulos permitidos estão em scripts/apoio/cerca-de-ipc.mjs.',
        },
        {
          selector: "MemberExpression[property.name='ipc'][object.name='webContents'], MemberExpression[property.name='ipc'][object.property.name='webContents']",
          message: 'webContents.ipc cria canal fora do contrato.',
        },
        {
          selector: "CallExpression[callee.property.name=/^(send|postMessage)$/][callee.object.name='webContents'], CallExpression[callee.property.name=/^(send|postMessage)$/][callee.object.property.name='webContents']",
          message: 'Eventos e portas saem pelo registro do contrato (emissor), não por webContents direto.',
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
