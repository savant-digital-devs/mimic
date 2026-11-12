import js from '@eslint/js';
import globals from 'globals';
import playwright from 'eslint-plugin-playwright';
import tseslint from 'typescript-eslint';
import vitest from '@vitest/eslint-plugin';
import { ARQUIVOS_DO_CONTRATO, LIBERACOES, MARCAS_DE_IPC } from './scripts/apoio/cerca-de-ipc.mjs';

/**
 * Cerca de IPC: só os módulos do contrato falam com o Electron por canal, cada um só com as marcas que usa (a tabela fica em
 * scripts/apoio/cerca-de-ipc.mjs, a mesma do teste meta). Qualquer outro canal escaparia da conferência de remetente, do limite,
 * do esquema e do inventário. Um bloco para todo o src/ (com todas as marcas) e um por arquivo liberado (com as marcas dele fora).
 */
function blocosDaCercaDeIpc() {
  const regra = (marcas) => [
    'error',
    ...marcas.flatMap((marca) =>
      MARCAS_DE_IPC[marca].seletores.map((selector) => ({
        selector,
        message: `Canal de IPC só pelo contrato (src/compartilhado/canais.ts): "${marca}" fora dos módulos liberados em scripts/apoio/cerca-de-ipc.mjs.`,
      })),
    ),
  ];
  const todas = Object.keys(MARCAS_DE_IPC);
  return [
    { files: ['src/**/*.{ts,tsx}'], ignores: [...ARQUIVOS_DO_CONTRATO, 'src/**/*.test.ts'], rules: { 'no-restricted-syntax': regra(todas) } },
    ...Object.entries(LIBERACOES).map(([arquivo, liberadas]) => ({
      files: [arquivo],
      rules: { 'no-restricted-syntax': regra(todas.filter((marca) => !liberadas.includes(marca))) },
    })),
  ];
}

export default tseslint.config(
  { ignores: ['saida/**', 'node_modules/**', 'test-results/**', 'docs/**', '.superpowers/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.mjs', 'scripts/**'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['src/principal/**', 'src/preload/**', 'src/sonda/**', '*.ts', 'testes/**'],
    languageOptions: { globals: { ...globals.node, __MIMIC_TESTE__: 'readonly', __MIMIC_DEV__: 'readonly' } },
  },
  {
    files: ['src/interface/**'],
    languageOptions: { globals: { ...globals.browser, __MIMIC_TESTE__: 'readonly', __MIMIC_DEV__: 'readonly' } },
  },
  {
    // Só os módulos de arquivos, de dados e de log (grava mimic.log) importam fs (D-050); testes e scripts ficam de fora.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/principal/arquivos/**', 'src/principal/dados/**', 'src/principal/log/**', 'src/**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['fs', 'node:fs', 'fs/*', 'node:fs/*'], message: 'Só src/principal/arquivos/, dados/ e log/ podem importar fs.' },
          ],
        },
      ],
    },
  },
  ...blocosDaCercaDeIpc(),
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
