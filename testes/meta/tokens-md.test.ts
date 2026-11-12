import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LARGURAS } from '../../src/interface/estilo/tokens';

// R-06.6: tokens.md registra a tabela de estados por componente antes da primeira tela. CA-06.11: o resultado de cada
// combinação de visão, árvore e painel em 800 px segue a tabela de tokens.md, que por sua vez segue a ordem de R-06.5.

const tokensMd = readFileSync(resolve('docs', 'produto', 'tokens.md'), 'utf8').replaceAll('\r\n', '\n');

const COMPONENTES = [
  'ícone de projeto',
  'linha da árvore',
  'aba',
  'botão',
  'item de menu',
  'opção de cor',
  'interruptor',
  'divisória',
  'segmento do seletor de visão',
  'chip',
  'aba e marca de estado do painel',
  'campo de texto',
  'link',
  'item de sugestão',
  'item de problema',
  'lâmpada',
];
const ESTADOS = ['repouso', 'sobre', 'foco', 'pressionado', 'selecionado', 'desabilitado', 'carregando'];

/** Linhas da primeira tabela depois do título "## <titulo>": cabeçalho e corpo, células sem as bordas. */
function tabela(titulo: string): { cabecalho: string[]; linhas: string[][] } {
  const inicio = tokensMd.indexOf(`\n## ${titulo}\n`);
  if (inicio < 0) return { cabecalho: [], linhas: [] };
  const depois = tokensMd.slice(inicio + titulo.length + 5);
  const fim = depois.search(/\n## /);
  const trecho = (fim < 0 ? depois : depois.slice(0, fim)).split('\n');
  const celulas = trecho.filter((l) => l.trim().startsWith('|')).map((l) => l.trim().slice(1, -1).split('|').map((c) => c.trim()));
  const [cabecalho = [], , ...linhas] = celulas;
  return { cabecalho, linhas };
}

type Visao = 'Editor' | 'Terminal' | 'Dividir';

/** O que R-06.5 manda em 800 px: árvore encolhe, painel encolhe, árvore some, painel sobrepõe, Dividir mostra um lado. */
function esperado(visao: Visao, arvorePedida: boolean, painelPedido: boolean): string[] {
  const total = LARGURAS.janelaMinima - LARGURAS.barraDeProjetos;
  const minimo = visao === 'Dividir' ? LARGURAS.areaMinimaDividir : LARGURAS.areaMinima;
  let arvore = arvorePedida ? LARGURAS.arvore : 0;
  let painel = painelPedido ? LARGURAS.painel : 0;
  let sobreposto = false;
  const area = (): number => total - arvore - (sobreposto ? 0 : painel);
  if (area() < minimo && arvorePedida) arvore = Math.max(LARGURAS.arvoreMinima, total - painel - minimo);
  if (area() < minimo && painelPedido) painel = Math.max(LARGURAS.painelMinimo, total - arvore - minimo);
  if (area() < minimo && arvorePedida) {
    arvore = 0;
    if (painelPedido) painel = Math.min(LARGURAS.painel, Math.max(LARGURAS.painelMinimo, total - minimo));
  }
  if (area() < minimo && painelPedido) {
    sobreposto = true;
    painel = LARGURAS.painel;
  }
  return [
    visao,
    arvorePedida ? 'visível' : 'escondida',
    painelPedido ? 'aberto' : 'fechado',
    arvore === 0 ? 'escondida' : `${arvore} px`,
    !painelPedido ? 'fechado' : sobreposto ? `sobreposto, ${painel} px` : `${painel} px`,
    `${area()} px`,
    visao !== 'Dividir' ? '—' : area() >= minimo ? 'os dois' : 'só o lado com foco',
  ];
}

describe('tokens.md', () => {
  it('a tabela de estados tem os 16 componentes de R-06.6, cada um com os 7 estados preenchidos', () => {
    const { cabecalho, linhas } = tabela('Estados por componente');
    expect(cabecalho.map((c) => c.toLowerCase())).toEqual(['componente', ...ESTADOS]);
    expect(linhas.map((l) => l[0]?.toLowerCase())).toEqual(COMPONENTES);
    for (const linha of linhas) {
      expect(linha, linha[0]).toHaveLength(1 + ESTADOS.length);
      for (const [indice, celula] of linha.slice(1).entries()) {
        expect(celula.length, `${linha[0]} / ${ESTADOS[indice]}`).toBeGreaterThan(3);
      }
    }
  });

  it('a tabela de 800 px tem as 12 combinações (3 visões × árvore × painel) com o resultado de R-06.5', () => {
    const { cabecalho, linhas } = tabela('Layout em 800 px');
    expect(cabecalho).toEqual(['Visão', 'Árvore pedida', 'Painel pedido', 'Árvore', 'Painel', 'Área principal', 'Lados de Dividir']);
    const combinacoes = (['Editor', 'Terminal', 'Dividir'] as const).flatMap((visao) =>
      [true, false].flatMap((arvore) => [true, false].map((painel) => esperado(visao, arvore, painel))),
    );
    expect(linhas).toEqual(combinacoes);
  });

  it('em 800 px com árvore, Dividir e painel: árvore escondida, painel sobreposto e os dois lados visíveis (CA-06.11)', () => {
    expect(esperado('Dividir', true, true)).toEqual(['Dividir', 'visível', 'aberto', 'escondida', `sobreposto, ${LARGURAS.painel} px`, '746 px', 'os dois']);
  });

  it('registra os ajustes de contraste com o antes e o depois', () => {
    const { cabecalho, linhas } = tabela('Ajustes sobre o mockup');
    expect(cabecalho).toEqual(['Token', 'Mockup', 'Ajustado', 'Contraste antes', 'Contraste depois', 'Motivo']);
    expect(linhas.length).toBeGreaterThan(0);
  });
});
