// Salvamento automático (F-08, D-020): grava a aba suja entre 1 e 2 segundos depois da última tecla (cada tecla reinicia a
// contagem) e na hora nos gatilhos de R-08.1 (o editor perde o foco, troca de aba, troca de projeto, a janela perde o foco,
// fechar). Nunca grava aba em conflito, apagada no disco ou de quem desfez uma alteração externa, e nunca recria arquivo
// (R-08.2): `podeGravarSozinha` decide, e a gravação é sempre a comum (`conferir`), que o principal recusa se o disco mudou
// (CA-08.3, CA-08.4). Falha (R-03.10): a aba fica em "falha ao salvar" e só a próxima edição dispara nova tentativa, sem
// empilhar avisos (CA-08.7). Sem React, sem `window`: o armazém e o relógio são injetados (CA-08.1 com relógio falso).
import { ATRASO_DO_SALVAMENTO_AUTOMATICO_MS } from '../../compartilhado/editor/contrato';
import { podeGravarSozinha, type EstadoDoEditor } from './estado-do-editor';

export interface RelogioDaInterface {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(alca: unknown): void;
}

export interface SalvamentoAutomatico {
  ligado(): boolean;
  /** Ligar grava na hora as abas sujas que ele pode gravar; desligar cancela as contagens em andamento (R-08.4). */
  definirLigado(ligado: boolean): void;
  /** Gatilho imediato de uma aba (o editor perdeu o foco, a aba deixou de ser a ativa). Resolve `true` se ela ficou limpa. */
  gravarAgora(abaId: string): Promise<boolean>;
  /** Troca de projeto e fechar projeto: todas as abas sujas do projeto. Resolve quando as gravações terminam. */
  gravarDoProjeto(projetoId: string): Promise<void>;
  /** A janela perdeu o foco ou vai fechar: todas as abas sujas de todos os projetos. */
  gravarTodas(): Promise<void>;
  encerrar(): void;
}

export interface DependenciasDoSalvamentoAutomatico {
  armazem: Pick<EstadoDoEditor, 'aba' | 'obter' | 'salvar' | 'assinar' | 'assinarEdicao'>;
  relogio?: RelogioDaInterface;
  atrasoMs?: number;
}

const RELOGIO_REAL: RelogioDaInterface = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (alca) => clearTimeout(alca as ReturnType<typeof setTimeout>),
};

export function criarSalvamentoAutomatico(deps: DependenciasDoSalvamentoAutomatico): SalvamentoAutomatico {
  const { armazem } = deps;
  const relogio = deps.relogio ?? RELOGIO_REAL;
  const atrasoMs = deps.atrasoMs ?? ATRASO_DO_SALVAMENTO_AUTOMATICO_MS;
  const contagens = new Map<string, unknown>();
  /** Abas cuja última tentativa automática falhou e que não foram editadas depois: só a próxima edição tenta de novo (R-03.10). */
  const falharam = new Set<string>();
  /** A aba ativa de cada projeto, para perceber a troca de aba. */
  let ativas = new Map<string, string | null>();
  let ligado = false;

  const cancelar = (abaId: string): void => {
    const alca = contagens.get(abaId);
    if (alca !== undefined) relogio.clearTimeout(alca);
    contagens.delete(abaId);
  };

  const gravar = async (abaId: string, forcar = false): Promise<boolean> => {
    cancelar(abaId);
    const aba = armazem.aba(abaId);
    if (!ligado || !podeGravarSozinha(aba)) return false;
    if (aba.falha !== null && falharam.has(abaId) && !forcar) return false;
    const limpa = await armazem.salvar(abaId);
    if (armazem.aba(abaId)?.falha != null) falharam.add(abaId);
    else falharam.delete(abaId);
    return limpa;
  };

  const gravarVarias = async (abas: readonly string[], forcar = false): Promise<void> => {
    await Promise.all(abas.map((abaId) => gravar(abaId, forcar)));
  };

  const todas = (): string[] => [...armazem.obter().porProjeto.values()].flatMap(({ abas }) => abas.map((a) => a.id));

  const pararEdicao = armazem.assinarEdicao((abaId) => {
    // Editou: a falha anterior não impede mais a nova tentativa, e a contagem recomeça (CA-08.1).
    falharam.delete(abaId);
    cancelar(abaId);
    if (!ligado || !podeGravarSozinha(armazem.aba(abaId))) return;
    contagens.set(
      abaId,
      relogio.setTimeout(() => {
        contagens.delete(abaId);
        void gravar(abaId);
      }, atrasoMs),
    );
  });

  const pararRetrato = armazem.assinar(() => {
    const agora = new Map<string, string | null>();
    for (const [projetoId, { ativaId }] of armazem.obter().porProjeto) agora.set(projetoId, ativaId);
    const antes = ativas;
    ativas = agora;
    // Trocou de aba dentro do projeto: a que saiu é gravada na hora (R-08.1). Aba fechada já não existe e não é gravada aqui.
    for (const [projetoId, anterior] of antes) {
      if (anterior !== null && agora.get(projetoId) !== anterior) void gravar(anterior);
    }
    // Abas que saíram (fechadas, projeto que saiu da barra): a contagem delas não tem mais o que gravar.
    for (const abaId of [...contagens.keys()]) if (!armazem.aba(abaId)) cancelar(abaId);
  });

  return {
    ligado: () => ligado,

    definirLigado(novo) {
      if (ligado === novo) return;
      ligado = novo;
      if (!novo) {
        for (const abaId of [...contagens.keys()]) cancelar(abaId);
        return;
      }
      // Ligar: tudo o que pode ser gravado vai agora, inclusive o que tinha falhado.
      void gravarVarias(todas(), true);
    },

    gravarAgora: (abaId) => gravar(abaId),
    gravarDoProjeto: (projetoId) => gravarVarias((armazem.obter().porProjeto.get(projetoId)?.abas ?? []).map((a) => a.id)),
    gravarTodas: () => gravarVarias(todas()),

    encerrar() {
      pararEdicao();
      pararRetrato();
      for (const abaId of [...contagens.keys()]) cancelar(abaId);
    },
  };
}
