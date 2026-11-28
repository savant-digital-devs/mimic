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

const PADRAO_DE_FS = { group: ['fs', 'node:fs', 'fs/*', 'node:fs/*'], message: 'Só src/principal/arquivos/, dados/, identidade/, workspaces/ e log/ podem importar fs.' };

/**
 * R-16.8 e D-086: a rede sai de um módulo único do principal (src/principal/rede/). Fora dele, nenhum arquivo do src/ importa
 * cliente HTTP nem soquete (os módulos do Node, o `net` do Electron, bibliotecas de pedido) nem usa `fetch`, `XMLHttpRequest`,
 * `WebSocket` ou `EventSource`. O padrão entra em todo bloco de no-restricted-imports, porque a regra não se soma entre blocos.
 */
const SO_NO_MODULO_DE_REDE = 'Rede só em src/principal/rede/ (R-16.8, D-086).';
const PADRAO_DE_REDE = {
  group: ['http', 'node:http', 'https', 'node:https', 'http2', 'node:http2', 'net', 'node:net', 'tls', 'node:tls', 'dgram', 'node:dgram', 'undici', 'undici/*', 'axios', 'node-fetch', 'got', 'ws'],
  message: SO_NO_MODULO_DE_REDE,
};
const NET_DO_ELECTRON = { name: 'electron', importNames: ['net', 'ClientRequest'], message: SO_NO_MODULO_DE_REDE };
const MODULO_DE_REDE = 'src/principal/rede/**';
/** O servidor de GraphQL (D-265) lê os `.graphql` da pasta do projeto num único arquivo, sob o modelo de permissões do Node (só leitura). */
const LEITURA_DO_SERVIDOR_DE_GRAPHQL = 'src/servidores/graphql/leitura-do-projeto.ts';
const GLOBAIS_DE_REDE = ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource'].map((name) => ({ name, message: SO_NO_MODULO_DE_REDE }));

/**
 * Fronteiras de importação entre camadas (plano 03, tarefa 4): compartilhado não importa principal nem interface; interface não
 * importa principal; a sonda só importa compartilhado e principal/arquivos/verificar-pasta. A regra no-restricted-imports não se
 * soma entre blocos (vale o último que casa), por isso o bloco de código repete o padrão do fs. Casa pelo texto do import (regex).
 */
function blocosDeFronteiras() {
  const naSonda = 'src/sonda/ só importa src/compartilhado/ e src/principal/arquivos/verificar-pasta.ts.';
  const camadas = [
    {
      pasta: 'src/compartilhado',
      proibidos: [
        { regex: '(^|/)principal(/|$)', message: 'src/compartilhado/ não importa src/principal/.' },
        { regex: '(^|/)interface(/|$)', message: 'src/compartilhado/ não importa src/interface/.' },
      ],
    },
    {
      pasta: 'src/interface',
      proibidos: [{ regex: '(^|/)principal(/|$)', message: 'src/interface/ não importa src/principal/ (só pelo contrato em src/compartilhado/).' }],
    },
    {
      pasta: 'src/sonda',
      proibidos: [
        { regex: '(^|/)principal/(?!arquivos/verificar-pasta$)', message: naSonda },
        { regex: '(^|/)principal$', message: naSonda },
        { regex: '(^|/)interface(/|$)', message: naSonda },
      ],
    },
  ];
  return camadas.flatMap(({ pasta, proibidos }) => [
    { files: [`${pasta}/**/*.{ts,tsx}`], ignores: ['src/**/*.test.ts'], rules: { 'no-restricted-imports': ['error', { paths: [NET_DO_ELECTRON], patterns: [PADRAO_DE_FS, PADRAO_DE_REDE, ...proibidos] }] } },
    { files: [`${pasta}/**/*.test.ts`], rules: { 'no-restricted-imports': ['error', { patterns: proibidos }] } },
  ]);
}

export default tseslint.config(
  { ignores: ['saida/**', 'node_modules/**', 'test-results/**', 'docs/**', '.superpowers/**', '.claude/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.mjs', 'scripts/**'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['src/principal/**', 'src/preload/**', 'src/sonda/**', '*.ts', 'testes/**'],
    languageOptions: { globals: { ...globals.node, __MIMIC_TESTE__: 'readonly', __MIMIC_DEV__: 'readonly', __MIMIC_COMMIT__: 'readonly' } },
  },
  {
    files: ['src/interface/**'],
    languageOptions: { globals: { ...globals.browser, __MIMIC_TESTE__: 'readonly', __MIMIC_DEV__: 'readonly', __MIMIC_COMMIT__: 'readonly' } },
  },
  {
    // Rede só no módulo de rede (R-16.8): vale para todo o src/, inclusive arquivos, dados e log, que o bloco do fs não cobre.
    files: ['src/**/*.{ts,tsx}'],
    ignores: [MODULO_DE_REDE, 'src/**/*.test.ts'],
    rules: {
      'no-restricted-imports': ['error', { paths: [NET_DO_ELECTRON], patterns: [PADRAO_DE_REDE] }],
      'no-restricted-globals': ['error', ...GLOBAIS_DE_REDE],
    },
  },
  {
    // Só os módulos de arquivos, de dados, de identidade, de workspaces e de log (grava mimic.log) importam fs (D-050); testes e scripts ficam de fora.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/principal/arquivos/**', 'src/principal/dados/**', 'src/principal/identidade/**', 'src/principal/workspaces/**', 'src/principal/log/**', LEITURA_DO_SERVIDOR_DE_GRAPHQL, MODULO_DE_REDE, 'src/**/*.test.ts'],
    rules: { 'no-restricted-imports': ['error', { paths: [NET_DO_ELECTRON], patterns: [PADRAO_DE_FS, PADRAO_DE_REDE] }] },
  },
  {
    // O módulo de rede importa o cliente HTTP, e continua sem fs.
    files: [MODULO_DE_REDE],
    ignores: ['src/**/*.test.ts'],
    rules: { 'no-restricted-imports': ['error', { patterns: [PADRAO_DE_FS] }] },
  },
  ...blocosDeFronteiras(),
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
