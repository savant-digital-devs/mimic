// Achatamento da árvore de um projeto em linhas, na ordem em que a tela desenha (D-146, D-149). Puro: sem DOM nem React.
// A raiz não vira linha (o nome do projeto é o rótulo); o estado da raiz (vazia, negada, erro) é da tela (D-132 (1)).
import type { LinkDoItem, ListagemDaPasta, TipoDeItem } from '../../compartilhado/arvore/contrato';
import type { CodigoErro } from '../../compartilhado/erros';
import type { ArvoreDoProjeto, LeituraDaPasta } from './estado-da-arvore';

export interface Linha {
  /** Relativo do item (`src\app`), único na árvore; linha de estado e de "mais" leva a chave da pasta com sufixo. */
  chave: string;
  nome: string;
  /** 0 para os filhos da raiz (`aria-level` é `nivel + 1`). */
  nivel: number;
  tipo: TipoDeItem;
  link: LinkDoItem;
  expansivel: boolean;
  aberta: boolean;
  /** A pasta tem uma leitura em curso (o indicador aparece depois de 200 ms, na tela). */
  lendo: boolean;
  /** Índice da linha da pasta-mãe nesta lista; -1 no primeiro nível. */
  indicePai: number;
  /** Posição entre os irmãos, a partir de 1 (`aria-posinset`). */
  posicao: number;
  /** Quantas linhas a pasta-mãe tem neste nível, contando a de "mais" (`aria-setsize`). */
  irmaos: number;
  papel: 'item' | 'estado' | 'mais';
  estado?: 'vazia' | 'negada' | 'fora' | 'erro';
  codigo?: CodigoErro;
  /** Itens além do teto da pasta (linha "mais"). */
  resto?: number;
}

/** Sufixos que não podem ser parte de um nome de arquivo (o NUL nunca está num nome do disco). */
export const SUFIXO_DO_ESTADO = '\u0000estado';
export const SUFIXO_DO_MAIS = '\u0000mais';

/** O que a pasta aberta mostra agora: a listagem lida, a anterior durante a releitura (sem piscar), ou nada. */
function listagemVisivel(leitura: LeituraDaPasta | undefined): ListagemDaPasta | null {
  if (leitura === undefined) return null;
  if (leitura.tipo === 'lida') return leitura.listagem;
  if (leitura.tipo === 'lendo') return leitura.anterior;
  return null;
}

function linhaDeEstado(pasta: string, nivel: number, indicePai: number, leitura: LeituraDaPasta): Linha | null {
  const base = {
    chave: pasta + SUFIXO_DO_ESTADO,
    nome: '',
    nivel,
    tipo: 'outro' as const,
    link: 'nao' as const,
    expansivel: false,
    aberta: false,
    lendo: false,
    indicePai,
    posicao: 1,
    irmaos: 1,
    papel: 'estado' as const,
  };
  if (leitura.tipo === 'erro') {
    const codigo = leitura.codigo;
    const estado = codigo === 'ACESSO_NEGADO' ? 'negada' : codigo === 'FORA_DO_PROJETO' ? 'fora' : 'erro';
    return { ...base, estado, codigo };
  }
  const listagem = listagemVisivel(leitura);
  if (listagem !== null && listagem.nomes.length === 0 && listagem.total === 0) return { ...base, estado: 'vazia' };
  return null;
}

function percorrer(arvore: ArvoreDoProjeto, pasta: string, nivel: number, indicePai: number, saida: Linha[]): void {
  const listagem = listagemVisivel(arvore.leituras.get(pasta));
  if (listagem === null) return;
  const { nomes, tipos, links, total } = listagem;
  const resto = total - nomes.length;
  const irmaos = nomes.length + (resto > 0 ? 1 : 0);
  const prefixo = pasta === '' ? '' : pasta + '\\';
  for (let i = 0; i < nomes.length; i++) {
    const nome = nomes[i] ?? '';
    const tipo = tipos[i] ?? 'outro';
    const link = links[i] ?? 'nao';
    const chave = prefixo + nome;
    const expansivel = tipo === 'pasta' && link !== 'quebrado';
    const aberta = expansivel && arvore.abertas.has(chave);
    const leitura = aberta ? arvore.leituras.get(chave) : undefined;
    const indice = saida.length;
    saida.push({
      chave,
      nome,
      nivel,
      tipo,
      link,
      expansivel,
      aberta,
      lendo: leitura?.tipo === 'lendo',
      indicePai,
      posicao: i + 1,
      irmaos,
      papel: 'item',
    });
    if (!aberta || leitura === undefined) continue;
    const estado = linhaDeEstado(chave, nivel + 1, indice, leitura);
    if (estado !== null) saida.push(estado);
    else percorrer(arvore, chave, nivel + 1, indice, saida);
  }
  if (resto > 0) {
    saida.push({
      chave: pasta + SUFIXO_DO_MAIS,
      nome: '',
      nivel,
      tipo: 'outro',
      link: 'nao',
      expansivel: false,
      aberta: false,
      lendo: false,
      indicePai,
      posicao: irmaos,
      irmaos,
      papel: 'mais',
      resto,
    });
  }
}

// O retrato troca de identidade também na seleção e na observação; `abertas` e `leituras` só quando a árvore muda. A
// memória por essas duas evita refazer as linhas (O(linhas abertas)) num clique numa pasta de 20.000 itens.
const memoria = new WeakMap<ArvoreDoProjeto['leituras'], { abertas: ArvoreDoProjeto['abertas']; linhas: Linha[] }>();

/**
 * As linhas da árvore aberta, em ordem: percorre a raiz e as pastas abertas lidas. O(linhas mostradas); chamar só quando
 * o retrato muda, nunca na rolagem. A lista devolvida é compartilhada entre chamadas com as mesmas leituras: não mudar.
 */
export function achatar(arvore: ArvoreDoProjeto): Linha[] {
  const guardada = memoria.get(arvore.leituras);
  if (guardada !== undefined && guardada.abertas === arvore.abertas) return guardada.linhas;
  const linhas: Linha[] = [];
  percorrer(arvore, '', 0, -1, linhas);
  memoria.set(arvore.leituras, { abertas: arvore.abertas, linhas });
  return linhas;
}
