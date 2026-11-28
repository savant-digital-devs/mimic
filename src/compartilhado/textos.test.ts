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
  acoesDoProjeto,
  MARCA_DA_BARRA_DE_TITULO,
  MOVER_PARA,
  ROTULO_DO_SELETOR_DE_PROJETOS,
  ROTULO_WORKSPACE,
  rotuloDaOpcaoDeProjeto,
  SO_ESTE_PROJETO,
  tituloDaJanela,
  TODOS_OS_PROJETOS,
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

describe('F-17: textos herdados, seletor de projetos e título da janela', () => {
  it('textos: "Todos os projetos", "Só este projeto", "Workspace do ClickUp"', () => {
    expect(TODOS_OS_PROJETOS).toBe('Todos os projetos');
    expect(SO_ESTE_PROJETO).toBe('Só este projeto');
    expect(ROTULO_WORKSPACE).toBe('Workspace do ClickUp');
  });

  it('tituloDaJanela: os quatro casos de R-17.3', () => {
    expect(tituloDaJanela('Hiperbanco', 'geopay-back', 'index.ts')).toBe('index.ts — geopay-back — Mimic Labs');
    expect(tituloDaJanela('Hiperbanco', 'geopay-back', null)).toBe('geopay-back — Mimic Labs');
    expect(tituloDaJanela('Hiperbanco', null, null)).toBe('Hiperbanco — Mimic Labs');
    expect(tituloDaJanela(null, null, null)).toBe('Mimic Labs');
    expect(MARCA_DA_BARRA_DE_TITULO).toBe('Mimic Labs');
  });

  it('seletor de projetos: "Projeto", "Ações do projeto <nome>", "Mover para…" e o nome falado da opção', () => {
    expect(ROTULO_DO_SELETOR_DE_PROJETOS).toBe('Projeto');
    expect(acoesDoProjeto('geopay-back')).toBe('Ações do projeto geopay-back');
    expect(MOVER_PARA).toBe('Mover para…');
    expect(rotuloDaOpcaoDeProjeto('geopay-back', [])).toBe('geopay-back');
    expect(rotuloDaOpcaoDeProjeto('geopay-back', ['terminal em execução'])).toBe('geopay-back, terminal em execução');
  });
});
