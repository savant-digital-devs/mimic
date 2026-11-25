import { describe, expect, it } from 'vitest';
import { ARQUIVOS_NA_TELA, modeloDaPesquisa as modeloLimitado, PASTAS_NA_TELA } from './agrupar';

describe('só os melhores nomes de cada grupo (D-276)', () => {
  it('corta pastas e arquivos na tela, mantém os totais e a navegação contínua', () => {
    const muitos = (prefixo: string) => Array.from({ length: 20 }, (_, i) => `${prefixo}${i}`);
    const modelo = modeloLimitado({ estado: 'pronto', pastas: muitos('p'), totalDePastas: 20, arquivos: muitos('a.ts'), totalDeArquivos: 20, texto: [], totalDeOcorrencias: 0, limitado: false });
    expect(modelo.pastas).toHaveLength(PASTAS_NA_TELA);
    expect(modelo.arquivos).toHaveLength(ARQUIVOS_NA_TELA);
    expect(modelo.totalDePastas).toBe(20);
    expect(modelo.navegaveis.map((i) => i.indice)).toEqual(Array.from({ length: PASTAS_NA_TELA + ARQUIVOS_NA_TELA }, (_, i) => i));
  });
});
import type { ResultadoDaPesquisa } from '../../compartilhado/pesquisa/contrato';
import { modeloDaPesquisa, modeloVazio, nomeEPasta, partesDoTrecho, pontoDaOcorrencia } from './agrupar';

const resultado: ResultadoDaPesquisa = {
  estado: 'pronto',
  pastas: ['src\\pedidos', 'docs'],
  totalDePastas: 7,
  arquivos: ['src\\pedidos\\servico.ts', 'LEIA.md'],
  totalDeArquivos: 2,
  texto: [
    {
      relativo: 'src\\pedidos\\servico.ts',
      total: 3,
      ocorrencias: [
        { linha: 4, coluna: 9, trecho: 'const alvo = 1;', inicio: 6, fim: 10 },
        { linha: 12, coluna: 2, trecho: 'alvo()', inicio: 0, fim: 4 },
      ],
    },
    { relativo: 'README.md', total: 1, ocorrencias: [{ linha: 1, coluna: 0, trecho: 'alvo', inicio: 0, fim: 4 }] },
  ],
  totalDeOcorrencias: 3,
  limitado: false,
};

describe('nomeEPasta', () => {
  it('separa o nome da pasta, com barra comum na pasta', () => {
    expect(nomeEPasta('src\\pedidos\\servico.ts')).toEqual({ nome: 'servico.ts', pasta: 'src/pedidos' });
    expect(nomeEPasta('LEIA.md')).toEqual({ nome: 'LEIA.md', pasta: '' });
  });
});

describe('modeloDaPesquisa', () => {
  const modelo = modeloDaPesquisa(resultado);

  it('numera os itens navegáveis em ordem contínua: pastas, arquivos e depois as ocorrências arquivo a arquivo', () => {
    expect(modelo.navegaveis.map((item) => [item.tipo, item.indice, item.relativo])).toEqual([
      ['pasta', 0, 'src\\pedidos'],
      ['pasta', 1, 'docs'],
      ['arquivo', 2, 'src\\pedidos\\servico.ts'],
      ['arquivo', 3, 'LEIA.md'],
      ['ocorrencia', 4, 'src\\pedidos\\servico.ts'],
      ['ocorrencia', 5, 'src\\pedidos\\servico.ts'],
      ['ocorrencia', 6, 'README.md'],
    ]);
  });

  it('cada item aponta para o próprio lugar na lista navegável', () => {
    for (const [posicao, item] of modelo.navegaveis.entries()) expect(item.indice).toBe(posicao);
  });

  it('mantém as contagens do principal (o total antes do corte) e o aviso de limite', () => {
    expect(modelo.totalDePastas).toBe(7);
    expect(modelo.pastas).toHaveLength(2);
    expect(modelo.totalDeOcorrencias).toBe(3);
    expect(modelo.texto.map((arquivo) => [arquivo.nome, arquivo.pasta, arquivo.total, arquivo.itens.length])).toEqual([
      ['servico.ts', 'src/pedidos', 3, 2],
      ['README.md', '', 1, 1],
    ]);
    expect(modeloDaPesquisa({ ...resultado, limitado: true }).limitado).toBe(true);
  });

  it('sem nada, o modelo é vazio', () => {
    expect(modeloVazio(modeloDaPesquisa({ ...resultado, pastas: [], arquivos: [], texto: [], totalDeOcorrencias: 0 }))).toBe(true);
    expect(modeloVazio(modelo)).toBe(false);
  });
});

describe('partesDoTrecho', () => {
  it('separa o que vem antes, o achado e o que vem depois', () => {
    expect(partesDoTrecho('const alvo = 1;', 6, 10)).toEqual({ antes: 'const ', achado: 'alvo', depois: ' = 1;' });
  });

  it('limites fora do trecho ficam presos às pontas', () => {
    expect(partesDoTrecho('abc', 1, 99)).toEqual({ antes: 'a', achado: 'bc', depois: '' });
    expect(partesDoTrecho('abc', -3, 2)).toEqual({ antes: '', achado: 'ab', depois: 'c' });
    expect(partesDoTrecho('abc', 5, 9)).toEqual({ antes: 'abc', achado: '', depois: '' });
  });
});

describe('pontoDaOcorrencia', () => {
  it('a linha do editor começa em 0 e a da pesquisa, em 1', () => {
    expect(pontoDaOcorrencia({ linha: 12, coluna: 2, trecho: 'x', inicio: 0, fim: 1 })).toEqual({ linha: 11, coluna: 2 });
  });
});
