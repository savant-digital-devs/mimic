import { describe, expect, it } from 'vitest';
import { LIMITE_DO_TRECHO } from './contrato';
import { criarCasador, ocorrenciasNoTexto, trechoDaLinha } from './ocorrencias';

const padrao = { maiusculas: false, palavraInteira: false };

function acharTudo(texto: string, consulta: string, opcoes = padrao, limite = 100) {
  const casador = criarCasador(consulta, opcoes);
  if (casador === null) throw new Error('consulta sem casador');
  return ocorrenciasNoTexto(texto, casador, limite);
}

describe('criarCasador', () => {
  it('consulta vazia ou só de espaços não procura nada', () => {
    expect(criarCasador('', padrao)).toBeNull();
    expect(criarCasador('   ', padrao)).toBeNull();
  });

  it('trata a consulta como texto literal: os caracteres de expressão regular perdem o significado', () => {
    const { total } = acharTudo('a.c abc a+b (x) [y] $z ^w \\d', '.');
    expect(total).toBe(1);
    for (const literal of ['a+b', '(x)', '[y]', '$z', '^w', '\\d', 'a.c']) expect(acharTudo('a.c abc a+b (x) [y] $z ^w \\d', literal).total, literal).toBe(1);
  });

  it('uma expressão que travaria a busca é só texto e responde na hora', () => {
    const inicio = Date.now();
    const { total } = acharTudo(`${'a'.repeat(60)}!`, '(a+)+$');
    expect(total).toBe(0);
    expect(Date.now() - inicio).toBeLessThan(500);
  });
});

describe('ocorrenciasNoTexto', () => {
  it('sem diferenciar maiúsculas acha as três formas; diferenciando, só a exata', () => {
    const texto = 'Mimic mimic MIMIC';
    expect(acharTudo(texto, 'mimic').total).toBe(3);
    expect(acharTudo(texto, 'mimic', { maiusculas: true, palavraInteira: false }).total).toBe(1);
    expect(acharTudo(texto, 'Mimic', { maiusculas: true, palavraInteira: false }).ocorrencias[0]?.coluna).toBe(0);
  });

  it('palavra inteira recusa o achado colado em letra, número ou sublinhado', () => {
    const texto = 'casa casas _casa casa1 a casa. (casa)';
    const inteira = { maiusculas: false, palavraInteira: true };
    expect(acharTudo(texto, 'casa').total).toBe(6);
    expect(acharTudo(texto, 'casa', inteira).ocorrencias.map((o) => o.coluna)).toEqual([0, 25, 32]);
  });

  it('palavra inteira com acento e com ponta que não é letra', () => {
    const inteira = { maiusculas: false, palavraInteira: true };
    expect(acharTudo('ação nação', 'ação', inteira).ocorrencias.map((o) => o.coluna)).toEqual([0]);
    expect(acharTudo('foo( afoo(', 'foo(', inteira).ocorrencias.map((o) => o.coluna)).toEqual([0]);
  });

  it('numera a linha a partir de 1 e a coluna a partir de 0, com os três tipos de quebra', () => {
    const texto = 'um\r\ndois alvo\rtres\nquatro alvo alvo';
    const achados = acharTudo(texto, 'alvo').ocorrencias.map((o) => [o.linha, o.coluna]);
    expect(achados).toEqual([
      [2, 5],
      [4, 7],
      [4, 12],
    ]);
  });

  it('ignora a marca de ordem de bytes no começo: a coluna da primeira linha é a do editor', () => {
    expect(acharTudo(`${String.fromCharCode(0xfeff)}alvo`, 'alvo').ocorrencias[0]).toMatchObject({ linha: 1, coluna: 0 });
  });

  it('conta todas as ocorrências mas guarda só as primeiras do limite', () => {
    const resultado = acharTudo('x\n'.repeat(10), 'x', padrao, 3);
    expect(resultado.total).toBe(10);
    expect(resultado.ocorrencias.map((o) => o.linha)).toEqual([1, 2, 3]);
  });

  it('texto sem o termo volta vazio', () => {
    expect(acharTudo('nada aqui', 'alvo')).toEqual({ total: 0, ocorrencias: [] });
  });

  it('o mesmo casador serve para vários textos seguidos', () => {
    const casador = criarCasador('alvo', padrao)!;
    expect(ocorrenciasNoTexto('alvo', casador, 10).total).toBe(1);
    expect(ocorrenciasNoTexto('alvo alvo', casador, 10).total).toBe(2);
    expect(ocorrenciasNoTexto('nada', casador, 10).total).toBe(0);
  });
});

describe('trechoDaLinha', () => {
  it('tira o recuo e deixa o achado marcado dentro do trecho', () => {
    const { trecho, inicio, fim } = trechoDaLinha('    const alvo = 1;   ', 10, 4);
    expect(trecho).toBe('const alvo = 1;');
    expect(trecho.slice(inicio, fim)).toBe('alvo');
  });

  it('linha longa: corta o começo com reticências e mantém o achado à vista e o trecho no limite', () => {
    const linha = `${'a'.repeat(300)}ALVO${'b'.repeat(300)}`;
    const { trecho, inicio, fim } = trechoDaLinha(linha, 300, 4);
    expect(trecho.startsWith('…')).toBe(true);
    expect(trecho.length).toBeLessThanOrEqual(LIMITE_DO_TRECHO);
    expect(trecho.slice(inicio, fim)).toBe('ALVO');
    expect(inicio).toBeLessThan(40);
  });

  it('achado no começo de linha longa não ganha reticências e o fim cortado fica dentro do limite', () => {
    const { trecho, inicio, fim } = trechoDaLinha(`ALVO${'b'.repeat(500)}`, 0, 4);
    expect(trecho.startsWith('…')).toBe(false);
    expect(trecho).toHaveLength(LIMITE_DO_TRECHO);
    expect(trecho.slice(inicio, fim)).toBe('ALVO');
  });

  it('o achado maior que o trecho é cortado no fim do trecho', () => {
    const { trecho, fim } = trechoDaLinha('x'.repeat(400), 0, 400);
    expect(fim).toBe(trecho.length);
  });
});
