// O estado de "abrir arquivo pelo nome" (F-12): o campo aberto ou não, o texto digitado, a lista e o item selecionado. Sem
// React e sem `window`: a porta com o principal e a lista de abas recentes são injetadas, para testar sem Electron.
//
// A lista de arquivos do projeto e a comparação ficam no principal (`arquivos.buscar`): daqui só sai o texto digitado e só
// chegam caminhos relativos ao projeto (D-050). Com o campo vazio a lista é a das abas abertas, da mais recente para a mais
// antiga (R-12.3), que é da interface. Resposta de um pedido antigo (a pessoa já digitou outra coisa) é descartada.
import type { Resultado } from '../../compartilhado/erros';
import type { MudancaDoIndice, ResultadoDaBusca } from '../../compartilhado/indice/contrato';

type Projeto = { id: string; pastaId: string };

/** A porta com o principal: a mesma forma do canal `arquivos.buscar`. */
export interface PortaDaBusca {
  buscar(e: { projetoId: string; pastaId: string; consulta: string }): Promise<Resultado<ResultadoDaBusca>>;
}

export interface ItemDaBusca {
  /** Relativo à pasta do projeto, com `\`: é o que vai para `editor.abrir`. */
  relativo: string;
  nome: string;
  /** A pasta do arquivo, como o campo a mostra (com `/`, como no mockup); vazia na raiz do projeto. */
  pasta: string;
}

export interface RetratoDaBusca {
  aberta: boolean;
  projeto: Projeto | null;
  consulta: string;
  /** `abertos`: campo vazio, as abas abertas (R-12.3). `busca`: o que o principal devolveu para o texto. */
  origem: 'abertos' | 'busca';
  itens: readonly ItemDaBusca[];
  /** O índice do item selecionado; -1 sem itens. O primeiro nasce selecionado (R-12.1). */
  selecionado: number;
  /** Quantos arquivos casam com o texto, antes do corte nos 50 melhores. */
  total: number;
  /** A lista do projeto ainda está sendo montada pela primeira vez (R-12.2). */
  indexando: boolean;
  /** R-12.2: "Lista limitada aos primeiros 50.000 arquivos". */
  limitado: boolean;
  /** Há um pedido sem resposta para o texto atual: "Nenhum arquivo encontrado" só aparece depois dela. */
  esperando: boolean;
}

export interface BuscaDeArquivos {
  /** O retrato atual; o mesmo objeto enquanto nada muda (para `useSyncExternalStore`). */
  obter(): RetratoDaBusca;
  assinar(ouvinte: () => void): () => void;
  /** Ctrl+P: abre o campo para o projeto, vazio, com as abas recentes; aberto, não muda nada. */
  abrir(projeto: Projeto): void;
  fechar(): void;
  digitar(texto: string): void;
  /** Setas (1 e -1, dando a volta), PageDown e PageUp (sem dar a volta). */
  mover(passo: number, darAVolta?: boolean): void;
  selecionar(indice: number): void;
  /** O item selecionado (o que Enter abre), ou `null` sem itens. */
  escolhido(): ItemDaBusca | null;
  /** O principal avisou que a lista de um projeto ficou pronta ou mudou (R-12.2): busca de novo, se for a do campo aberto. */
  indiceMudou(mudanca: MudancaDoIndice): void;
}

const FECHADA: RetratoDaBusca = { aberta: false, projeto: null, consulta: '', origem: 'abertos', itens: [], selecionado: -1, total: 0, indexando: false, limitado: false, esperando: false };

/** O relativo (com `\`) separado em nome e pasta de exibição. */
export function itemDoRelativo(relativo: string): ItemDaBusca {
  const corte = relativo.lastIndexOf('\\');
  return { relativo, nome: relativo.slice(corte + 1), pasta: corte < 0 ? '' : relativo.slice(0, corte).replaceAll('\\', '/') };
}

/** Texto só de espaços conta como campo vazio (o principal também os ignora). */
const vazia = (consulta: string): boolean => consulta.trim() === '';

export function criarBuscaDeArquivos(porta: PortaDaBusca, recentes: (projetoId: string) => readonly { relativo: string }[]): BuscaDeArquivos {
  let retrato = FECHADA;
  const ouvintes = new Set<() => void>();
  /** Sobe a cada pedido e ao fechar: a resposta de um pedido que não é o último é descartada. */
  let pedido = 0;

  const trocar = (parcial: Partial<RetratoDaBusca>): void => {
    retrato = { ...retrato, ...parcial };
    for (const ouvinte of [...ouvintes]) ouvinte();
  };

  const abertos = (projeto: Projeto): ItemDaBusca[] => recentes(projeto.id).map((aba) => itemDoRelativo(aba.relativo));

  /** Pergunta ao principal pelo texto atual. Com o campo vazio também pergunta: é o que começa a montar a lista (R-12.2). */
  const pedir = async (manterSelecao: boolean): Promise<void> => {
    const { projeto, consulta } = retrato;
    if (!retrato.aberta || projeto === null) return;
    const meu = ++pedido;
    if (!retrato.esperando) trocar({ esperando: true });
    let resposta: Resultado<ResultadoDaBusca>;
    try {
      resposta = await porta.buscar({ projetoId: projeto.id, pastaId: projeto.pastaId, consulta });
    } catch {
      resposta = { ok: false, erro: { codigo: 'INESPERADO', mensagem: '' } };
    }
    if (meu !== pedido || !retrato.aberta) return;
    // O projeto saiu da barra ou ficou indisponível, ou o canal falhou: sem lista. As abas abertas continuam valendo.
    if (!resposta.ok) {
      if (vazia(consulta)) trocar({ esperando: false, indexando: false, limitado: false });
      else trocar({ esperando: false, indexando: false, limitado: false, origem: 'busca', itens: [], selecionado: -1, total: 0 });
      return;
    }
    const { estado, resultados, total, limitado } = resposta.valor;
    const indexando = estado === 'indexando';
    if (vazia(consulta)) {
      trocar({ esperando: false, indexando, limitado });
      return;
    }
    const itens = resultados.map(itemDoRelativo);
    // A lista mudou no disco com o campo aberto: quem estava selecionado continua, se ainda está entre os melhores.
    const anterior = manterSelecao ? retrato.itens[retrato.selecionado]?.relativo : undefined;
    const mantido = anterior === undefined ? -1 : itens.findIndex((item) => item.relativo === anterior);
    trocar({ esperando: false, indexando, limitado, origem: 'busca', itens, total, selecionado: itens.length === 0 ? -1 : Math.max(0, mantido) });
  };

  return {
    obter: () => retrato,

    assinar(ouvinte) {
      ouvintes.add(ouvinte);
      return () => {
        ouvintes.delete(ouvinte);
      };
    },

    abrir(projeto) {
      if (retrato.aberta) return;
      const itens = abertos(projeto);
      trocar({ ...FECHADA, aberta: true, projeto, itens, total: itens.length, selecionado: itens.length === 0 ? -1 : 0 });
      void pedir(false);
    },

    fechar() {
      if (!retrato.aberta) return;
      pedido++;
      trocar(FECHADA);
    },

    digitar(texto) {
      const { projeto } = retrato;
      if (!retrato.aberta || projeto === null || texto === retrato.consulta) return;
      if (vazia(texto)) {
        const itens = abertos(projeto);
        trocar({ consulta: texto, origem: 'abertos', itens, total: itens.length, selecionado: itens.length === 0 ? -1 : 0 });
      } else {
        // Os resultados do texto anterior ficam na tela até a resposta chegar (ela vem em poucos milissegundos); as abas
        // abertas saem na hora, para Enter não abrir uma delas no lugar do que a pessoa acabou de digitar.
        trocar(retrato.origem === 'abertos' ? { consulta: texto, origem: 'busca', itens: [], selecionado: -1, total: 0, esperando: true } : { consulta: texto });
      }
      void pedir(false);
    },

    mover(passo, darAVolta = true) {
      const total = retrato.itens.length;
      if (total === 0) return;
      const destino = retrato.selecionado + passo;
      const selecionado = darAVolta ? ((destino % total) + total) % total : Math.min(total - 1, Math.max(0, destino));
      if (selecionado !== retrato.selecionado) trocar({ selecionado });
    },

    selecionar(indice) {
      if (indice >= 0 && indice < retrato.itens.length && indice !== retrato.selecionado) trocar({ selecionado: indice });
    },

    escolhido: () => retrato.itens[retrato.selecionado] ?? null,

    indiceMudou({ projetoId }) {
      if (retrato.aberta && retrato.projeto?.id === projetoId) void pedir(true);
    },
  };
}
