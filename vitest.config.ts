import { defineConfig } from 'vitest/config';

const comum = {
  globals: false,
  expect: { requireAssertions: true },
  passWithNoTests: true,
};

export default defineConfig({
  define: { __MIMIC_TESTE__: 'true', __MIMIC_DEV__: 'false' },
  test: {
    reporters: ['default', 'json'],
    outputFile: { json: 'saida/relatorios/vitest.json' },
    projects: [
      { extends: true, test: { ...comum, name: 'unitario', include: ['src/**/*.test.ts'] } },
      { extends: true, test: { ...comum, name: 'integracao', include: ['testes/integracao/**/*.test.ts'], testTimeout: 60_000, fileParallelism: false } },
      { extends: true, test: { ...comum, name: 'artefato-diario', globalSetup: ['testes/apoio/aquecimento-sac.ts'], include: ['testes/artefato-diario/**/*.test.ts'], fileParallelism: false, testTimeout: 120_000, hookTimeout: 120_000 } },
    ],
  },
});
