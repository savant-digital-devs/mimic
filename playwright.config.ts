import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'testes',
  retries: 0,
  forbidOnly: true,
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  outputDir: 'saida/playwright-resultados',
  reporter: [['list'], ['json', { outputFile: process.env.MIMIC_RELATORIO_PLAYWRIGHT ?? 'saida/relatorios/playwright.json' }]],
  globalSetup: './testes/apoio/preparacao-global.ts',
  projects: [
    { name: 'e2e', testDir: 'testes/e2e' },
    // Medições de desempenho rodam com um trabalhador só, para não competirem entre si.
    { name: 'desempenho', testDir: 'testes/desempenho', workers: 1 },
    // Entrada real do sistema (mouse e teclado por SendInput, 00-indice.md): fora da etapa ponta a ponta, só no
    // verificar:entrega, com a máquina ociosa, um teste por vez (o mouse e o primeiro plano são um só para a máquina).
    // Trava estrutural (D-124): o projeto só existe com MIMIC_ENTRADA_REAL=1, que só a etapa do verificar:entrega define;
    // `npx playwright test` sem ela nem enxerga o grupo, e `--project=entrada-real` sem ela dá "projeto não encontrado".
    ...(process.env.MIMIC_ENTRADA_REAL === '1' ? [{ name: 'entrada-real', testDir: 'testes/entrada-real', workers: 1, fullyParallel: false }] : []),
  ],
});
