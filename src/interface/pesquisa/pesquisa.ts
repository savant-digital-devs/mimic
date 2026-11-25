import type { Resultado } from '../../compartilhado/erros';
import type { MudancaDoIndice } from '../../compartilhado/indice/contrato';
import type { ResultadoDaPesquisa } from '../../compartilhado/pesquisa/contrato';
import { modeloDaPesquisa, type ItemDaPesquisa, type ModeloDaPesquisa } from './agrupar';

export const ATRASO_DA_DIGITACAO_MS = 250;
export const PASSO_DA_PAGINA = 10;

type Projeto = { id: string; pastaId: string };

export interface PortaDaPesquisa {
  pesquisar(e: { projetoId: string; pastaId: string; consulta: string; maiusculas: boolean; palavraInteira: boolean }): Promise<Resultado<ResultadoDaPesquisa>>;
}

export interface RelogioDaPesquisa {
  setTimeout(funcao: () => void, ms: number): unknown;
  clearTimeout(alca: unknown): void;
}

export type FaseDaPesquisa = 'ociosa' | 'aguardando' | 'buscando' | 'indexando' | 'pronta' | 'erro';

export interface RetratoDaPesquisa {
  aberta: boolean;
  projeto: Projeto | null;
  consulta: string;
  maiusculas: boolean;
  palavraInteira: boolean;
  fase: FaseDaPesquisa;
  modelo: ModeloDaPesquisa | null;
  selecionado: number;
  pedidoDeFoco: number;
}

export interface PesquisaGlobal {
  obter(): RetratoDaPesquisa;
  assinar(ouvinte: () => void): () => void;
  abrir(projeto: Projeto): void;
  fechar(): void;
  digitar(texto: string): void;
  alternarMaiusculas(): void;
  alternarPalavraInteira(): void;
  mover(passo: number, darAVolta?: boolean): void;
  selecionar(indice: number): void;
  escolhido(): ItemDaPesquisa | null;
  indiceMudou(mudanca: MudancaDoIndice): void;
}

const FECHADA: RetratoDaPesquisa = {
  aberta: false,
  projeto: null,
  consulta: '',
  maiusculas: false,
  palavraInteira: false,
  fase: 'ociosa',
  modelo: null,
  selecionado: -1,
  pedidoDeFoco: 0,
};

const vazia = (consulta: string): boolean => consulta.trim() === '';

export function criarPesquisaGlobal(porta: PortaDaPesquisa, relogio: RelogioDaPesquisa): PesquisaGlobal {
  let retrato = FECHADA;
  const ouvintes = new Set<() => void>();
  let pedido = 0;
  let alcaDoAtraso: unknown = null;

  const trocar = (parcial: Partial<RetratoDaPesquisa>): void => {
    retrato = { ...retrato, ...parcial };
    for (const ouvinte of [...ouvintes]) ouvinte();
  };

  const cancelarAtraso = (): void => {
    if (alcaDoAtraso === null) return;
    relogio.clearTimeout(alcaDoAtraso);
    alcaDoAtraso = null;
  };

  const zerar = (): Partial<RetratoDaPesquisa> => ({ fase: 'ociosa', modelo: null, selecionado: -1 });

  const pedir = async (): Promise<void> => {
    cancelarAtraso();
    const { projeto, consulta, maiusculas, palavraInteira } = retrato;
    if (!retrato.aberta || projeto === null) return;
    if (vazia(consulta)) {
      pedido++;
      trocar(zerar());
      return;
    }
    const meu = ++pedido;
    trocar({ fase: 'buscando' });
    let resposta: Resultado<ResultadoDaPesquisa>;
    try {
      resposta = await porta.pesquisar({ projetoId: projeto.id, pastaId: projeto.pastaId, consulta, maiusculas, palavraInteira });
    } catch {
      resposta = { ok: false, erro: { codigo: 'INESPERADO', mensagem: '' } };
    }
    if (meu !== pedido || !retrato.aberta) return;
    if (!resposta.ok) {
      trocar({ fase: 'erro', modelo: null, selecionado: -1 });
      return;
    }
    if (resposta.valor.estado === 'indexando') {
      trocar({ fase: 'indexando', modelo: null, selecionado: -1 });
      return;
    }
    const modelo = modeloDaPesquisa(resposta.valor);
    trocar({ fase: 'pronta', modelo, selecionado: modelo.navegaveis.length === 0 ? -1 : 0 });
  };

  const agendar = (): void => {
    cancelarAtraso();
    pedido++;
    if (vazia(retrato.consulta)) {
      trocar(zerar());
      return;
    }
    trocar({ fase: 'aguardando' });
    alcaDoAtraso = relogio.setTimeout(() => {
      alcaDoAtraso = null;
      void pedir();
    }, ATRASO_DA_DIGITACAO_MS);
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
      const mesmo = retrato.projeto?.id === projeto.id && retrato.projeto.pastaId === projeto.pastaId;
      if (retrato.aberta && mesmo) {
        trocar({ pedidoDeFoco: retrato.pedidoDeFoco + 1 });
        return;
      }
      cancelarAtraso();
      pedido++;
      const lembrada = mesmo ? { consulta: retrato.consulta, maiusculas: retrato.maiusculas, palavraInteira: retrato.palavraInteira } : { consulta: '', maiusculas: false, palavraInteira: false };
      trocar({ ...FECHADA, ...lembrada, aberta: true, projeto, pedidoDeFoco: retrato.pedidoDeFoco + 1 });
      if (!vazia(lembrada.consulta)) void pedir();
    },

    fechar() {
      if (!retrato.aberta) return;
      cancelarAtraso();
      pedido++;
      trocar({ aberta: false, fase: 'ociosa', modelo: null, selecionado: -1 });
    },

    digitar(texto) {
      if (!retrato.aberta || texto === retrato.consulta) return;
      trocar({ consulta: texto });
      agendar();
    },

    alternarMaiusculas() {
      if (!retrato.aberta) return;
      trocar({ maiusculas: !retrato.maiusculas });
      void pedir();
    },

    alternarPalavraInteira() {
      if (!retrato.aberta) return;
      trocar({ palavraInteira: !retrato.palavraInteira });
      void pedir();
    },

    mover(passo, darAVolta = true) {
      const total = retrato.modelo?.navegaveis.length ?? 0;
      if (total === 0) return;
      const destino = retrato.selecionado + passo;
      const selecionado = darAVolta ? ((destino % total) + total) % total : Math.min(total - 1, Math.max(0, destino));
      if (selecionado !== retrato.selecionado) trocar({ selecionado });
    },

    selecionar(indice) {
      const total = retrato.modelo?.navegaveis.length ?? 0;
      if (indice >= 0 && indice < total && indice !== retrato.selecionado) trocar({ selecionado: indice });
    },

    escolhido: () => retrato.modelo?.navegaveis[retrato.selecionado] ?? null,

    indiceMudou({ projetoId }) {
      if (retrato.aberta && retrato.projeto?.id === projetoId && retrato.fase === 'indexando') void pedir();
    },
  };
}
