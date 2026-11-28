import { describe, expect, it } from 'vitest';
import { lerManifestoDoKaiser, MAXIMO_DE_ENTRADAS_DO_MANIFESTO, TAMANHO_MAXIMO_DO_MANIFESTO } from './manifesto-do-kaiser';

// O leitor puro do manifesto do Kaiser (R-17.8): o texto e o caminho real vêm de fora; aqui só se confere o que chega a
// `resolverReal` e o que é aceito, pulado ou inválido.

const RAIZ = 'C:\\Users\\eu\\kaiser';
const comDev = (devs: unknown[]): string => JSON.stringify({ raiz: RAIZ.replaceAll('\\', '/'), projetos: devs.map((dev, i) => ({ nome: `p${i}`, repositorio: 'Dono/x', dev })) });

/** `resolverReal` espião: existe tudo o que começa por `dev\`; anota cada pedido. */
function espiao(existentes: (relativo: string) => string | null = (r) => (r.toLowerCase().startsWith('dev\\') ? `${RAIZ}\\${r}` : null)) {
  const pedidos: string[] = [];
  return { pedidos, resolver: (relativo: string) => (pedidos.push(relativo), existentes(relativo)) };
}

describe('manifesto do Kaiser (R-17.8)', () => {
  it('CA-17.2 (manifesto): hostis, inexistente e repetida são puladas e contadas; resolverReal nunca recebe UNC, absoluto nem .. que sai da raiz', () => {
    const { pedidos, resolver } = espiao();
    const texto = comDev([
      '..\\..\\Windows',
      'dev\\..\\..\\fora',
      'C:\\',
      'C:\\Windows',
      '\\\\host\\x',
      '\\\\?\\C:\\Windows',
      '\\raiz-da-unidade',
      'D:relativo',
      'dev/inexistente-mas-pedido/../../nada',
      'analise/x',
      `${RAIZ.toLowerCase().replaceAll('\\', '/')}/dev/api`,
      'dev/api',
      'dev/./web/',
      'dev/web:fluxo',
      'dev/NUL',
      'dev/ponto.',
    ]);
    const lido = lerManifestoDoKaiser(RAIZ, texto, resolver);
    expect(lido).toEqual({ entradas: [`${RAIZ}\\dev\\api`, `${RAIZ}\\dev\\web`], puladas: 14 });
    for (const pedido of pedidos) {
      expect(pedido, pedido).not.toMatch(/^[\\/]|^[a-z]:/i);
      expect(pedido.split('\\'), pedido).not.toContain('..');
    }
    // O absoluto do Kaiser real (dentro da raiz, com barras normais e outra caixa) chega como relativo.
    expect(pedidos).toContain('dev\\api');
  });

  it('CA-17.2 (manifesto): junção que leva para fora da raiz é pulada; a própria raiz também', () => {
    const { resolver } = espiao((r) => (r === 'dev\\junta' ? 'C:\\Windows' : r === 'dev\\volta' ? RAIZ : `${RAIZ}\\${r}`));
    expect(lerManifestoDoKaiser(RAIZ, comDev(['dev/junta', 'dev/volta', 'dev/ok']), resolver)).toEqual({ entradas: [`${RAIZ}\\dev\\ok`], puladas: 2 });
  });

  it('CA-17.2 (manifesto): manifesto quebrado é inválido', () => {
    const { resolver, pedidos } = espiao();
    for (const texto of ['', '{', 'null', '[1]', '"x"', '{"projetos": 3}', '{"outra": []}']) expect(lerManifestoDoKaiser(RAIZ, texto, resolver), texto).toBeNull();
    expect(pedidos).toEqual([]);
    // Com BOM e entradas sem `dev`: válido, as sem `dev` puladas.
    expect(lerManifestoDoKaiser(RAIZ, `\uFEFF${JSON.stringify({ projetos: [{ nome: 'sem' }, { dev: 'dev/a' }, 'texto'] })}`, resolver)).toEqual({ entradas: [`${RAIZ}\\dev\\a`], puladas: 2 });
  });

  it('CA-17.32 (manifesto): 300 KiB ou 250 entradas → inválido; 256 KiB e 200 entradas ainda valem', () => {
    const { resolver } = espiao();
    expect(TAMANHO_MAXIMO_DO_MANIFESTO).toBe(256 * 1024);
    expect(MAXIMO_DE_ENTRADAS_DO_MANIFESTO).toBe(200);
    const base = comDev(['dev/a']);
    const preencher = (bytes: number) => base.replace('{', `{"x":"${'a'.repeat(bytes - base.length - 7)}",`);
    expect(preencher(300 * 1024).length).toBe(300 * 1024);
    expect(lerManifestoDoKaiser(RAIZ, preencher(300 * 1024), resolver)).toBeNull();
    expect(lerManifestoDoKaiser(RAIZ, preencher(256 * 1024), resolver)).toEqual({ entradas: [`${RAIZ}\\dev\\a`], puladas: 0 });
    expect(lerManifestoDoKaiser(RAIZ, preencher(256 * 1024 + 1), resolver)).toBeNull();
    expect(lerManifestoDoKaiser(RAIZ, comDev(Array.from({ length: 250 }, (_, i) => `dev/r${i}`)), resolver)).toBeNull();
    expect(lerManifestoDoKaiser(RAIZ, comDev(Array.from({ length: 200 }, (_, i) => `dev/r${i}`)), resolver)?.entradas).toHaveLength(200);
  });
});
