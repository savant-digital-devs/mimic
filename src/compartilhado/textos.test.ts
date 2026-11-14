import { describe, expect, it } from 'vitest';
import {
  caractereInvisivel,
  falhaAoAtualizarArvore,
  falhaAoCopiarCaminho,
  falhaAoMostrarNoExplorer,
  maisItensNaArvore,
  motivoDentroDoProjeto,
  motivoJaEhAPastaDoProjeto,
  semLeitura,
} from './textos';

describe('textos da D-138 (5)', () => {
  it.each([
    [1, 'e mais 1 item'],
    [2, 'e mais 2 itens'],
    [1999, 'e mais 1.999 itens'],
    [18000, 'e mais 18.000 itens'],
  ])('linha de excesso da árvore com %i: "%s" (singular e ponto de milhar)', (n, texto) => {
    expect(maisItensNaArvore(n)).toBe(texto);
  });

  it('erro de leitura da árvore usa o modelo "Não foi possível ler <caminho>: <motivo>"', () => {
    expect(semLeitura('C:\\proj', 'tempo esgotado')).toBe('Não foi possível ler C:\\proj: tempo esgotado');
  });

  it('"Localizar pasta" na mesma pasta de outro aberto: "já é a pasta do projeto <nome>"; aninhada continua "está dentro"', () => {
    expect(motivoJaEhAPastaDoProjeto('Loja')).toBe('já é a pasta do projeto Loja');
    expect(motivoDentroDoProjeto('Loja')).toBe('está dentro do projeto Loja');
  });
});

describe('CA-02.7: textos da árvore', () => {
  it('caractereInvisivel("U+202E") é "caractere U+202E"', () => {
    expect(caractereInvisivel('U+202E')).toBe('caractere U+202E');
    expect(caractereInvisivel('U+0000')).toBe('caractere U+0000');
  });

  it('as falhas das ações do menu da árvore usam o modelo "Não foi possível <ação>: <motivo>"', () => {
    expect(falhaAoCopiarCaminho('erro inesperado')).toBe('Não foi possível copiar o caminho: erro inesperado');
    expect(falhaAoAtualizarArvore('erro inesperado')).toBe('Não foi possível atualizar a árvore: erro inesperado');
    expect(falhaAoMostrarNoExplorer('erro inesperado')).toBe('Não foi possível mostrar no Explorer: erro inesperado');
  });
});
