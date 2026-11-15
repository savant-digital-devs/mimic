// Vigia dos arquivos abertos em aba (fatia 07; R-03.8, R-03.9, D-056, D-057): avisa quando um deles muda no disco por fora do
// Mimic, some ou volta. Não assina nada: ouve os eventos da observação do projeto (a mesma assinatura da árvore, D-052) e, nos
// projetos sem observação ativa (pasta em rede, observação que falhou), confere por consulta periódica.
//
// A gravação do próprio Mimic nunca vira aviso (D-173): enquanto ela corre (`gravando`) a conferência espera, e depois dela o
// disco é igual à versão conhecida. A exclusão só é declarada depois de 300 ms (R-03.9), porque outros programas gravam
// apagando e recriando. Nada do conteúdo nem do caminho vai ao log.
import { ATRASO_DA_EXCLUSAO_MS, type EstadoNoDisco, type MudancaNoDisco, type VersaoDoDisco } from '../../compartilhado/editor/contrato';
import type { GerenteDeObservacao } from '../arvore/gerente-de-observacao';
import { registrarErro } from '../log/log';
import type { ServicoDeProjetos } from '../projetos/servico';
import type { Relogio } from '../projetos/sonda';
import type { ServicoDoEditor } from './servico-do-editor';

/** Espera para juntar os eventos de uma mesma alteração (um programa costuma gerar vários por gravação). */
export const ATRASO_DA_CONFERENCIA_MS = 100;
/** De quanto em quanto tempo os projetos sem observação ativa são conferidos (dentro dos 2 s de R-03.8). */
export const INTERVALO_DA_CONSULTA_MS = 1_500;

const RELOGIO_REAL: Relogio = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (alca) => clearTimeout(alca as NodeJS.Timeout),
};

export interface DependenciasDoVigia {
  editor: Pick<ServicoDoEditor, 'abertosDe' | 'conferir' | 'gravando' | 'versaoConhecida'>;
  servico: Pick<ServicoDeProjetos, 'visao' | 'raizDe'>;
  gerente: Pick<GerenteDeObservacao, 'aoEventosDeDisco' | 'estado'>;
  relogio?: Relogio;
}

export interface VigiaDosAbertos {
  iniciar(): void;
  aoMudar(ouvinte: (m: MudancaNoDisco) => void): () => void;
  /** Confere todos os arquivos abertos do projeto. */
  conferirProjeto(projetoId: string): void;
  encerrar(): void;
}

interface Acompanhado {
  alca: unknown;
  /** A conferência agendada é a confirmação de uma exclusão: evento novo não a adianta. */
  confirmando: boolean;
  /** O que já foi avisado deste arquivo (a marca do conteúdo, ou `apagado`); `null` enquanto o disco é o conhecido. */
  avisada: string | null;
  /** A versão conhecida do arquivo quando `avisada` foi decidida. */
  base: VersaoDoDisco | null;
}

export function criarVigiaDosAbertos(deps: DependenciasDoVigia): VigiaDosAbertos {
  const relogio = deps.relogio ?? RELOGIO_REAL;
  const { editor, servico, gerente } = deps;
  const acompanhados = new Map<string, Acompanhado>();
  const ouvintes = new Set<(m: MudancaNoDisco) => void>();
  let pararDeOuvir: (() => void) | null = null;
  let consulta: unknown = null;
  let iniciado = false;
  let encerrado = false;

  const idDe = (projetoId: string, chave: string): string => `${projetoId}\n${chave}`;
  const acompanhado = (id: string): Acompanhado => {
    let a = acompanhados.get(id);
    if (!a) {
      a = { alca: null, confirmando: false, avisada: null, base: null };
      acompanhados.set(id, a);
    }
    return a;
  };

  const emitir = (projetoId: string, pastaId: string, chave: string, estado: EstadoNoDisco): void => {
    for (const ouvinte of [...ouvintes]) {
      try {
        ouvinte({ projetoId, pastaId, chave, estado });
      } catch (erro) {
        registrarErro('editor', 'editor.vigia_ouvinte', erro);
      }
    }
  };

  const agendar = (projetoId: string, chave: string, ms: number, confirmacao = false): void => {
    if (encerrado) return;
    const a = acompanhado(idDe(projetoId, chave));
    // A confirmação da exclusão espera os 300 ms inteiros.
    if (a.alca !== null && a.confirmando && !confirmacao) return;
    if (a.alca !== null) relogio.clearTimeout(a.alca);
    a.confirmando = confirmacao;
    a.alca = relogio.setTimeout(() => {
      a.alca = null;
      void conferir(projetoId, chave, confirmacao).catch((erro: unknown) => registrarErro('editor', 'editor.vigia_conferir', erro));
    }, ms);
  };

  const conferir = async (projetoId: string, chave: string, confirmacao: boolean): Promise<void> => {
    if (encerrado) return;
    const id = idDe(projetoId, chave);
    const projeto = servico.visao().projetos.find((p) => p.id === projetoId);
    const raiz = projeto ? servico.raizDe(projeto.id, projeto.pastaId) : null;
    if (!projeto || raiz === null || !editor.abertosDe(projetoId).includes(chave)) {
      acompanhados.delete(id);
      return;
    }
    // Gravação do Mimic em andamento: o disco está no meio dela. Espera terminar (D-173).
    if (editor.gravando(projetoId, chave)) return agendar(projetoId, chave, ATRASO_DA_CONFERENCIA_MS, confirmacao);
    const antes = editor.versaoConhecida(projetoId, chave);
    const visto = await editor.conferir({ projetoId, raiz, relativo: chave });
    if (encerrado) return;
    // O Mimic gravou ou recarregou enquanto o disco era lido: a comparação foi contra a versão antiga. Confere de novo.
    if (editor.gravando(projetoId, chave) || editor.versaoConhecida(projetoId, chave) !== antes) return agendar(projetoId, chave, ATRASO_DA_CONFERENCIA_MS, confirmacao);
    const a = acompanhado(id);
    // O Mimic leu ou gravou o arquivo desde o último aviso: o que foi avisado era sobre a versão anterior.
    if (a.base !== antes) {
      a.base = antes;
      a.avisada = null;
    }
    if (visto.estado === 'indefinido') return;
    if (visto.estado === 'apagado') {
      // R-03.9: só depois de 300 ms sem o arquivo.
      if (!confirmacao) return agendar(projetoId, chave, ATRASO_DA_EXCLUSAO_MS, true);
      if (a.avisada !== 'apagado') {
        a.avisada = 'apagado';
        emitir(projetoId, projeto.pastaId, chave, 'apagado');
      }
      return;
    }
    if (visto.estado === 'igual') {
      // Voltou ao conteúdo conhecido depois de avisado (o arquivo apagado reapareceu igual, por exemplo).
      if (a.avisada !== null) {
        a.avisada = null;
        emitir(projetoId, projeto.pastaId, chave, 'presente');
      }
      return;
    }
    if (a.avisada !== visto.marca) {
      a.avisada = visto.marca;
      emitir(projetoId, projeto.pastaId, chave, 'alterado');
    }
  };

  const conferirProjeto = (projetoId: string): void => {
    for (const chave of editor.abertosDe(projetoId)) agendar(projetoId, chave, ATRASO_DA_CONFERENCIA_MS);
  };

  const aoEventos = (projetoId: string, relativos: readonly string[] | null): void => {
    const abertos = editor.abertosDe(projetoId);
    if (abertos.length === 0) return;
    if (relativos === null) return conferirProjeto(projetoId);
    const mudados = relativos.map((relativo) => relativo.toLowerCase());
    for (const chave of abertos) {
      // O evento pode ser do próprio arquivo ou de uma pasta acima dele (pasta apagada ou renomeada vem num evento só).
      if (mudados.some((mudado) => chave === mudado || chave.startsWith(`${mudado}\\`))) agendar(projetoId, chave, ATRASO_DA_CONFERENCIA_MS);
    }
  };

  /** Projetos sem observação ativa (rede, falha): ninguém avisa, então o vigia pergunta ao disco. */
  const consultar = (): void => {
    consulta = null;
    if (encerrado) return;
    try {
      for (const projeto of servico.visao().projetos) {
        if (projeto.estado === 'disponivel' && gerente.estado(projeto.id) !== 'ativa') conferirProjeto(projeto.id);
      }
    } catch (erro) {
      registrarErro('editor', 'editor.vigia_consulta', erro);
    }
    consulta = relogio.setTimeout(consultar, INTERVALO_DA_CONSULTA_MS);
  };

  return {
    iniciar() {
      if (iniciado || encerrado) return;
      iniciado = true;
      pararDeOuvir = gerente.aoEventosDeDisco(({ projetoId, relativos }) => aoEventos(projetoId, relativos));
      consulta = relogio.setTimeout(consultar, INTERVALO_DA_CONSULTA_MS);
    },

    aoMudar(ouvinte) {
      ouvintes.add(ouvinte);
      return () => {
        ouvintes.delete(ouvinte);
      };
    },

    conferirProjeto,

    encerrar() {
      encerrado = true;
      pararDeOuvir?.();
      pararDeOuvir = null;
      if (consulta !== null) relogio.clearTimeout(consulta);
      for (const a of acompanhados.values()) if (a.alca !== null) relogio.clearTimeout(a.alca);
      acompanhados.clear();
    },
  };
}
