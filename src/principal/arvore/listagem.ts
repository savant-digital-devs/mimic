import { LIMITE_DA_PASTA, type LinkDoItem, type ListagemDaPasta, type TipoDeItem } from '../../compartilhado/arvore/contrato';
import { escondidoNaArvore } from '../../compartilhado/arvore/escondidos';
import type { EntradaDeListagem } from '../arquivos/operacoes';

// Monta a resposta compacta de uma pasta (D-146): tira o que a árvore esconde (R-02.1, D-154), ordena (pastas antes,
// depois arquivos e outros, cada grupo em ordem natural) e corta no limite. Puro: sem `fs`.
//
// Custo (emenda 2 da auditoria): a chave de cada nome é calculada uma vez e comparada como texto; o `Intl.Collator` só
// desempata nomes de mesma chave, e por fim a unidade de código dá ordem estável numa pasta que distingue caixa.

const DESEMPATE = new Intl.Collator('pt-BR', { numeric: true });

/** Marca do começo de um bloco numérico na chave: acima da pontuação remapeada e abaixo das letras. */
const MARCA_DE_NUMERO = '0';

/**
 * Pontuação e símbolos ASCII vão para a faixa abaixo da marca de número, na ordem relativa em que estão, para ficarem antes
 * de números e letras (como no colador). Os demais caracteres seguem pela unidade de código.
 */
const PONTUACAO = ' !"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~';
const PONTUACAO_REMAPEADA = new Map<string, string>([...PONTUACAO].map((c, i) => [c, String.fromCharCode(1 + i)]));

/**
 * Chave de ordenação: minúsculas sem acento; cada bloco de dígitos vira a marca, o tamanho sem zeros à esquerda (num
 * caractere) e os dígitos, para `2` vir antes de `10`.
 */
function chaveDe(nome: string): string {
  const base = nome.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  let chave = '';
  let i = 0;
  while (i < base.length) {
    const c = base[i]!;
    if (c >= '0' && c <= '9') {
      let fim = i;
      while (fim < base.length && base[fim]! >= '0' && base[fim]! <= '9') fim++;
      const digitos = base.slice(i, fim).replace(/^0+(?=\d)/, '');
      chave += MARCA_DE_NUMERO + String.fromCharCode(Math.min(0x100 + digitos.length, 0xffff)) + digitos;
      i = fim;
      continue;
    }
    chave += PONTUACAO_REMAPEADA.get(c) ?? c;
    i++;
  }
  return chave;
}

interface Item {
  nome: string;
  tipo: TipoDeItem;
  link: LinkDoItem;
  grupo: number;
  chave: string;
}

function comparar(a: Item, b: Item): number {
  if (a.grupo !== b.grupo) return a.grupo - b.grupo;
  if (a.chave !== b.chave) return a.chave < b.chave ? -1 : 1;
  const colado = DESEMPATE.compare(a.nome, b.nome);
  if (colado !== 0) return colado;
  return a.nome < b.nome ? -1 : a.nome > b.nome ? 1 : 0;
}

/**
 * Pastas antes (inclui link de pasta, link `fora` de pasta e `nao-conferido`, que já chegam como `pasta`), depois
 * arquivos e outros. `total` conta o visível antes do corte; as três listas têm o mesmo tamanho.
 */
export function montarListagem(entradas: readonly EntradaDeListagem[], limite: number = LIMITE_DA_PASTA): ListagemDaPasta {
  const itens: Item[] = [];
  for (const e of entradas) {
    if (escondidoNaArvore(e.nome)) continue;
    itens.push({ nome: e.nome, tipo: e.tipo, link: e.link, grupo: e.tipo === 'pasta' ? 0 : 1, chave: chaveDe(e.nome) });
  }
  itens.sort(comparar);
  const cortados = itens.length > limite ? itens.slice(0, Math.max(0, limite)) : itens;
  return {
    total: itens.length,
    nomes: cortados.map((i) => i.nome),
    tipos: cortados.map((i) => i.tipo),
    links: cortados.map((i) => i.link),
  };
}
