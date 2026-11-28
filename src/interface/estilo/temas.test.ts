import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TEMAS, TOKENS } from '../../compartilhado/estilo/tokens';

// Plano 18a, tarefa 15 (R-17.16): temas.css e TEMAS (tokens.ts) dizem o mesmo, como tokens.css e TOKENS (CA-06.4). A barra
// de título calcula fundo e símbolo dos controles a partir de TEMAS; a interface pinta pelo temas.css.

const css = readFileSync(resolve('src', 'interface', 'estilo', 'temas.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** As declarações de todos os blocos com este seletor exato, na ordem (o último valor de cada nome vale, como no CSS). */
function declaracoes(seletor: string): Map<string, string> {
  const escapado = seletor.replace(/[.*+?^${}()|[\]\\]/g, (c) => `\\${c}`);
  const blocos = [...css.matchAll(new RegExp(`(?<=^|\\})\\s*${escapado}\\s*\\{([^}]*)\\}`, 'g'))].map((m) => m[1] ?? '');
  return new Map(blocos.flatMap((bloco) => [...bloco.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim().replace(/\s+/g, ' ')] as const)));
}

describe('temas.css e TEMAS dizem o mesmo', () => {
  for (const [tema, { cores, derivados }] of Object.entries(TEMAS)) {
    if (tema === 'padrao') continue;
    it(`${tema}: cada cor do tema e cada superfície tingida aparecem no bloco do tema, com o mesmo valor`, () => {
      const bloco = declaracoes(`:root[data-tema='${tema}']`);
      const coresNoCss = [...bloco].filter(([, valor]) => /^#[0-9a-f]{6}$/i.test(valor) || valor.startsWith('color-mix('));
      const esperadas = new Map<string, string>(Object.entries(cores));
      for (const [nome, d] of Object.entries(derivados)) esperadas.set(nome, `color-mix(in srgb, var(--pc) ${Math.round(d.proporcao * 1000) / 10}%, ${d.base})`);
      expect(new Map(coresNoCss)).toEqual(esperadas);
    });
  }

  it('o padrão não muda cor nenhuma (são os tokens de tokens.css)', () => {
    expect(TEMAS.padrao).toEqual({ cores: {}, derivados: {} });
  });

  it('as amostras do campo "Tema" usam só cores do próprio tema', () => {
    const raiz = declaracoes(':root');
    const amostras = [...raiz].filter(([nome]) => nome.startsWith('--amostra-'));
    expect(amostras.length).toBeGreaterThan(0);
    for (const [tema, { cores }] of Object.entries(TEMAS)) {
      const doTema = new Set(Object.values({ ...TOKENS, ...cores }));
      const destas = amostras.filter(([nome]) => nome.startsWith(`--amostra-${tema}-`));
      expect(destas.length, tema).toBe(3);
      for (const [nome, valor] of destas) expect(doTema.has(valor), `${nome}: ${valor}`).toBe(true);
    }
  });
});
