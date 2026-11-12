import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { problemasDeRelatorios } from '../../../scripts/apoio/relatorios.mjs';

const pastas: string[] = [];
afterEach(() => {
  while (pastas.length > 0) rmSync(pastas.pop() as string, { recursive: true, force: true });
});
function pastaComRelatorios(relatorios: Record<string, unknown>): string {
  const pasta = mkdtempSync(join(tmpdir(), 'mimic-relatorios-'));
  pastas.push(pasta);
  mkdirSync(pasta, { recursive: true });
  for (const [nome, conteudo] of Object.entries(relatorios)) writeFileSync(join(pasta, nome), typeof conteudo === 'string' ? conteudo : JSON.stringify(conteudo));
  return pasta;
}

describe('relatórios esperados do Playwright', () => {
  it('relatório ausente é problema (a etapa não pode passar sem rodar)', () => {
    const pasta = pastaComRelatorios({ 'playwright.json': { stats: { expected: 16, unexpected: 0 } } });
    const problemas = problemasDeRelatorios(pasta, ['playwright.json', 'playwright-desempenho.json']);
    expect(problemas).toHaveLength(1);
    expect(problemas[0]).toContain('playwright-desempenho.json');
    expect(problemas[0]).toMatch(/ausente/);
  });

  it('relatório com zero testes aprovados é problema', () => {
    const pasta = pastaComRelatorios({ 'playwright-desempenho.json': { stats: { expected: 0, unexpected: 0, skipped: 1 } } });
    const problemas = problemasDeRelatorios(pasta, ['playwright-desempenho.json']);
    expect(problemas).toHaveLength(1);
    expect(problemas[0]).toMatch(/nenhum teste/);
  });

  it('relatório ilegível é problema', () => {
    const pasta = pastaComRelatorios({ 'playwright.json': '{ não é json' });
    expect(problemasDeRelatorios(pasta, ['playwright.json'])).toHaveLength(1);
  });

  it('pasta ausente também reprova', () => {
    expect(problemasDeRelatorios(join(tmpdir(), 'mimic-relatorios-que-nao-existe'), ['playwright.json'])).toHaveLength(1);
  });

  it('todos presentes e com testes aprovados: sem problemas', () => {
    const pasta = pastaComRelatorios({
      'playwright.json': { stats: { expected: 16, unexpected: 0 } },
      'playwright-desempenho.json': { stats: { expected: 1, unexpected: 0 } },
    });
    expect(problemasDeRelatorios(pasta, ['playwright.json', 'playwright-desempenho.json'])).toEqual([]);
  });
});
