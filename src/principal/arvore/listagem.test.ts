import { describe, expect, it } from 'vitest';
import { LIMITE_DA_PASTA, type LinkDoItem, type TipoDeItem } from '../../compartilhado/arvore/contrato';
import type { EntradaDeListagem } from '../arquivos/operacoes';
import { montarListagem } from './listagem';

const arquivo = (nome: string): EntradaDeListagem => ({ nome, tipo: 'arquivo', link: 'nao' });
const pasta = (nome: string, link: LinkDoItem = 'nao'): EntradaDeListagem => ({ nome, tipo: 'pasta', link });
const de = (nome: string, tipo: TipoDeItem, link: LinkDoItem): EntradaDeListagem => ({ nome, tipo, link });

/** As mesmas entradas em ordem invertida e embaralhada por um passo fixo: a saída não pode depender da ordem do disco. */
function ordensDe(entradas: EntradaDeListagem[]): EntradaDeListagem[][] {
  const passo = entradas.map((_, i) => entradas[(i * 7 + 3) % entradas.length]!);
  return [entradas, [...entradas].reverse(), new Set(passo).size === entradas.length ? passo : entradas];
}

describe('CA-02.1: montarListagem', () => {
  it('pastas antes dos arquivos, Ábaco abelha éter Zebra nessa ordem, link de pasta no grupo das pastas, e .git fora da lista e do total', () => {
    const entradas = [
      arquivo('aa'),
      arquivo('Zebra'),
      arquivo('éter'),
      pasta('zz'),
      arquivo('abelha'),
      pasta('.git'),
      arquivo('.GIT'),
      pasta('link-de-pasta', 'dentro'),
      arquivo('Ábaco'),
      pasta('.github'),
      arquivo('.gitignore'),
      arquivo('.~mimic-0123456789abcdef.tmp'),
    ];
    for (const ordem of ordensDe(entradas)) {
      const listagem = montarListagem(ordem);
      expect(listagem.nomes).toEqual(['.github', 'link-de-pasta', 'zz', '.gitignore', 'aa', 'Ábaco', 'abelha', 'éter', 'Zebra']);
      expect(listagem.tipos).toEqual(['pasta', 'pasta', 'pasta', 'arquivo', 'arquivo', 'arquivo', 'arquivo', 'arquivo', 'arquivo']);
      expect(listagem.links).toEqual(['nao', 'dentro', 'nao', 'nao', 'nao', 'nao', 'nao', 'nao', 'nao']);
      expect(listagem.total).toBe(9);
    }
  });

  it('link fora, nao-conferido (que chegam como pasta) ficam com as pastas; outro e link quebrado ficam com os arquivos', () => {
    const listagem = montarListagem([
      de('b-quebrado', 'outro', 'quebrado'),
      de('a-arquivo', 'arquivo', 'nao'),
      de('c-fora', 'pasta', 'fora'),
      de('d-nao-conferido', 'pasta', 'nao-conferido'),
      de('e-outro', 'outro', 'nao'),
    ]);
    expect(listagem.nomes).toEqual(['c-fora', 'd-nao-conferido', 'a-arquivo', 'b-quebrado', 'e-outro']);
    expect(listagem.links).toEqual(['fora', 'nao-conferido', 'nao', 'quebrado', 'nao']);
    expect(listagem.tipos).toEqual(['pasta', 'pasta', 'arquivo', 'outro', 'outro']);
  });

  it('pontuação antes de números e números antes de letras; nomes que só diferem na caixa saem sempre na mesma ordem', () => {
    const entradas = ['b', '_x', '1', 'A', 'a', '10', '-y', '2'].map(arquivo);
    const esperado = montarListagem(entradas).nomes;
    expect(esperado.slice(0, 2).sort()).toEqual(['-y', '_x']);
    expect(esperado.slice(2, 5)).toEqual(['1', '2', '10']);
    expect(new Set(esperado.slice(5, 7))).toEqual(new Set(['a', 'A']));
    expect(esperado[7]).toBe('b');
    for (const ordem of ordensDe(entradas)) expect(montarListagem(ordem).nomes).toEqual(esperado);
  });

  it('pasta vazia dá listas vazias e total 0', () => {
    expect(montarListagem([])).toEqual({ total: 0, nomes: [], tipos: [], links: [] });
    expect(montarListagem([pasta('.git')])).toEqual({ total: 0, nomes: [], tipos: [], links: [] });
  });
});

describe('CA-C.3: montarListagem', () => {
  it('arquivo2 vem antes de arquivo10 (ordem natural)', () => {
    const listagem = montarListagem(['arquivo10', 'arquivo2', 'arquivo1', 'arquivo010b', 'arquivo3'].map(arquivo));
    expect(listagem.nomes.indexOf('arquivo2')).toBeLessThan(listagem.nomes.indexOf('arquivo10'));
    expect(listagem.nomes).toEqual(['arquivo1', 'arquivo2', 'arquivo3', 'arquivo10', 'arquivo010b']);
    // Oculto (começa com ponto) e ignorado (.gitignore lista, mas a árvore mostra) aparecem; .git de subpasta some pelo nome.
    expect(montarListagem([arquivo('.env'), pasta('node_modules')]).nomes).toEqual(['node_modules', '.env']);
  });
});

describe('CA-02.4: montarListagem', () => {
  it('50.001 entradas dão 50.000 nomes e total 50.001, e as três listas têm o mesmo tamanho', () => {
    expect(LIMITE_DA_PASTA).toBe(50_000);
    const entradas: EntradaDeListagem[] = [];
    for (let i = 0; i < LIMITE_DA_PASTA + 1; i++) entradas.push(i % 10 === 0 ? pasta(`p${i}`) : arquivo(`f${i}`));
    entradas.push(pasta('.git'));
    const listagem = montarListagem(entradas);
    expect(listagem.total).toBe(50_001);
    expect(listagem.nomes).toHaveLength(50_000);
    expect(listagem.tipos).toHaveLength(50_000);
    expect(listagem.links).toHaveLength(50_000);
    // O corte é depois da ordem: as 5.001 pastas vêm todas, e o último arquivo na ordem natural é o que sai.
    expect(listagem.tipos.filter((t) => t === 'pasta')).toHaveLength(5_001);
    expect(listagem.nomes[0]).toBe('p0');
    expect(listagem.nomes.at(-1)).toBe('f49998');
    expect(listagem.nomes).not.toContain('f49999');
  });

  it('o limite passado corta no tamanho pedido e conta o total antes do corte', () => {
    const listagem = montarListagem(['c', 'a', 'b'].map(arquivo), 2);
    expect(listagem).toEqual({ total: 3, nomes: ['a', 'b'], tipos: ['arquivo', 'arquivo'], links: ['nao', 'nao'] });
    expect(montarListagem(['a'].map(arquivo), 0)).toEqual({ total: 1, nomes: [], tipos: [], links: [] });
  });
});
