import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import pacote from '../../package.json';

describe('versões fixadas (D-044)', () => {
  const todas = { ...pacote.dependencies, ...pacote.devDependencies };

  it('toda dependência tem versão exata, sem ^ nem ~', () => {
    const inexatas = Object.entries(todas).filter(([, versao]) => !/^\d+\.\d+\.\d+$/.test(versao));
    expect(inexatas).toEqual([]);
  });

  it('Electron e os módulos nativos estão nas versões provadas na máquina', () => {
    expect(todas.electron).toBe('45.3.0');
    expect(todas['node-pty']).toBe('1.1.0');
    expect(todas['@parcel/watcher']).toBe('2.6.0');
  });

  it('o .nvmrc fica na série 24.22 do Node', () => {
    expect(readFileSync('.nvmrc', 'utf8').trim()).toMatch(/^24\.22\.\d+$/);
  });

  it('a constante de build __MIMIC_TESTE__ existe no ambiente de testes', () => {
    expect(__MIMIC_TESTE__).toBe(true);
  });
});
