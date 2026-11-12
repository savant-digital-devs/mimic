import { describe, expect, it } from 'vitest';
import { PARES, type Par } from './pares-de-contraste';
import { CHAVES_DA_PALETA, NEUTRO, PALETA, contraste, resolverCor } from './tokens';

// CA-06.14: calculado a partir dos tokens. Anel de foco com 3:1 sobre cada uma das 8 cores; bordas de campo, alças e borda
// do chip com 3:1; tom fraco com 4,5:1 sobre fundo, linha atual e diálogo; sublinhados de erro e de aviso com 3:1 sobre
// fundo, linha atual e seleção de texto (R-06.16, D-087).

const CORES = [...CHAVES_DA_PALETA.map((chave) => ({ nome: `${chave} ${PALETA[chave].nome}`, hex: PALETA[chave].hex })), { nome: 'neutro', hex: NEUTRO }];
const doCriterio = PARES.filter((par) => par.origem.startsWith('CA-06.14'));
const existe = (filtro: (par: Par) => boolean): boolean => doCriterio.some(filtro);

describe('CA-06.14: pares de contraste', () => {
  it('o anel de foco duplo tem linha sobre a cor do projeto (anel escuro) e sobre as superfícies (anel claro)', () => {
    expect(existe((p) => p.frente === '--foco-interno' && p.fundo === '--pc' && p.porCorDeProjeto && p.minimo === 3)).toBe(true);
    for (const fundo of ['--fundo', '--painel', '--elevado', '--dialogo', '--campo', '--titulo-fundo']) {
      expect(existe((p) => p.frente === '--foco' && p.fundo === fundo && p.minimo === 3), fundo).toBe(true);
    }
    expect(existe((p) => p.frente === '--foco' && p.fundo === '--foco-interno' && p.minimo === 3)).toBe(true);
  });

  it('bordas de campo e de controle, alças das divisórias e borda do chip e do seletor têm linha com 3:1', () => {
    expect(existe((p) => p.frente === '--borda-controle' && p.fundo === '--campo' && p.minimo === 3)).toBe(true);
    expect(existe((p) => p.frente === '--borda-controle' && p.fundo === '--elevado' && p.minimo === 3)).toBe(true);
    expect(existe((p) => p.frente === '--borda-controle' && p.fundo === '--titulo-fundo' && p.porCorDeProjeto)).toBe(true);
    expect(existe((p) => p.frente === '--alca' && p.fundo === '--fundo' && p.minimo === 3)).toBe(true);
    expect(existe((p) => p.frente === '--alca' && p.fundo === '--painel' && p.minimo === 3)).toBe(true);
    expect(existe((p) => p.frente === '--chip-borda' && p.fundo === '--titulo-fundo' && p.porCorDeProjeto && p.minimo === 3)).toBe(true);
  });

  it('o tom fraco tem linha com 4,5:1 sobre fundo, linha atual e diálogo', () => {
    for (const fundo of ['--fundo', '--linha-atual', '--dialogo']) {
      expect(existe((p) => p.frente === '--fraco' && p.fundo === fundo && p.minimo === 4.5), fundo).toBe(true);
    }
  });

  it('os sublinhados de erro e de aviso têm linha com 3:1 sobre fundo, linha atual e seleção de texto', () => {
    for (const frente of ['--erro', '--aviso']) {
      for (const fundo of ['--fundo', '--linha-atual', '--selecao-texto']) {
        expect(existe((p) => p.frente === frente && p.fundo === fundo && p.minimo === 3), `${frente} sobre ${fundo}`).toBe(true);
      }
    }
  });

  it('cada par atinge o mínimo, para as 8 cores e para o neutro quando depende da cor do projeto', () => {
    const falhas = doCriterio.flatMap((par) =>
      (par.porCorDeProjeto ? CORES : [{ nome: 'fixa', hex: NEUTRO }]).flatMap(({ nome, hex }) => {
        const valor = contraste(resolverCor(par.frente, hex), resolverCor(par.fundo, hex));
        return valor >= par.minimo ? [] : [`${par.nome} (${nome}): ${valor.toFixed(2)} < ${par.minimo}`];
      }),
    );
    expect(doCriterio.length).toBeGreaterThan(0);
    expect(falhas).toEqual([]);
  });
});
