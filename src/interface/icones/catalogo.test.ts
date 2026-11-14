import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { TIPOS_DE_ICONE, type TipoDeIcone } from '../../compartilhado/icones/tipos-de-arquivo';
import { enderecoDoIcone, FAMILIA_PADRAO, familiasDe, type Familia } from './catalogo';

// Plano 04, tarefa 1 (dívida D-143): o catálogo de ícones (R-02.7, R-09.1, R-09.2) conferido contra os arquivos copiados.

const FAMILIAS: readonly Familia[] = ['symbols', 'material'];
const arquivos = (familia: Familia): Set<string> =>
  new Set(readdirSync(fileURLToPath(new URL(`./svg/${familia}/`, import.meta.url))).map((nome) => nome.replace(/\.svg$/, '')));
const NO_DISCO: Record<Familia, Set<string>> = { symbols: arquivos('symbols'), material: arquivos('material') };

/** O endereço servido aponta para `svg/<familia>/<tipo>.svg`. */
const de = (familia: Familia, tipo: string) => new RegExp(`/svg/${familia}/${tipo}\\.svg$`);

describe('CA-02.2: catálogo de ícones', () => {
  it('sem escolha todo tipo dá o endereço da família Symbols, e a escolha de uma família sem o arquivo cai na outra', () => {
    expect(FAMILIA_PADRAO).toBe('symbols');
    for (const tipo of TIPOS_DE_ICONE) {
      const esperada: Familia = NO_DISCO.symbols.has(tipo) ? 'symbols' : 'material';
      expect(enderecoDoIcone(tipo), tipo).toMatch(de(esperada, tipo));
    }
    // Pasta aberta e fechada, e o genérico, vêm de Symbols.
    for (const tipo of ['pasta', 'pasta-aberta', 'generico'] as const) expect(enderecoDoIcone(tipo)).toMatch(de('symbols', tipo));

    // Só no Symbols (tsconfig) com a escolha Material: Symbols. Só no Material (leia-me, powershell) com a escolha Symbols: Material.
    const soSymbols = TIPOS_DE_ICONE.filter((t) => NO_DISCO.symbols.has(t) && !NO_DISCO.material.has(t));
    const soMaterial = TIPOS_DE_ICONE.filter((t) => NO_DISCO.material.has(t) && !NO_DISCO.symbols.has(t));
    expect(soSymbols).toContain('tsconfig');
    expect(soMaterial).toEqual(expect.arrayContaining(['leia-me', 'powershell']));
    for (const tipo of soSymbols) expect(enderecoDoIcone(tipo, { [tipo]: 'material' }), tipo).toMatch(de('symbols', tipo));
    for (const tipo of soMaterial) expect(enderecoDoIcone(tipo, { [tipo]: 'symbols' }), tipo).toMatch(de('material', tipo));

    // Com o arquivo nas duas, a escolha vale; a escolha de um tipo não muda os outros.
    expect(enderecoDoIcone('css', { css: 'material' })).toMatch(de('material', 'css'));
    expect(enderecoDoIcone('json', { css: 'material' })).toMatch(de('symbols', 'json'));
  });

  it('familiasDe bate com os arquivos de cada família', () => {
    for (const tipo of TIPOS_DE_ICONE) {
      expect(familiasDe(tipo), tipo).toEqual(FAMILIAS.filter((f) => NO_DISCO[f].has(tipo)));
      // Todo tipo tem ícone em alguma família.
      expect(familiasDe(tipo).length, tipo).toBeGreaterThan(0);
    }
    for (const tipo of ['generico', 'pasta', 'pasta-aberta'] as const) expect(familiasDe(tipo)).toEqual(['symbols', 'material']);
    // Nenhum arquivo fora da lista de tipos.
    for (const familia of FAMILIAS) for (const nome of NO_DISCO[familia]) expect(TIPOS_DE_ICONE as readonly string[], `${familia}/${nome}`).toContain(nome);
  });
});

describe('catálogo de ícones', () => {
  it('tipo fora da lista cai no genérico de Symbols, e o endereço nunca é data:', () => {
    expect(enderecoDoIcone('nao-existe' as TipoDeIcone)).toMatch(de('symbols', 'generico'));
    expect(familiasDe('nao-existe' as TipoDeIcone)).toEqual([]);
    for (const tipo of TIPOS_DE_ICONE) for (const familia of FAMILIAS) expect(enderecoDoIcone(tipo, { [tipo]: familia })).not.toMatch(/^data:/);
  });
});
