// O fechamento na interface (F-14, D-058, D-190): fechar o Mimic, um projeto ou tirar um projeto indisponível da lista passa
// por aqui, na ordem de R-14.4. Primeiro, em silêncio, o salvamento automático grava o que pode (R-14.1) e as gravações em
// andamento são esperadas (R-14.5), com limite. Depois coleta o que sobrou: aba não salva e terminal em execução (R-14.2).
// Sem pendência, fecha direto. Com pendência, o diálogo único aparece e só a resposta da pessoa decide; "Salvar tudo e
// fechar" grava tudo, pergunta antes de sobrescrever ou recriar (R-14.3) e, se alguma gravação falhar, não fecha nada.
// Encerrar os terminais e gravar os dados do Mimic é do principal, depois que isto confirma: salvar vem antes.
//
// Sem React e sem `window`: o editor, os terminais, os projetos, o relógio e quem executa o fechamento são injetados.
import { LIMITE_DA_ESPERA_AO_FECHAR_MS, type ModoDeSalvar } from '../../compartilhado/editor/contrato';
import type { CodigoComMotivo } from '../../compartilhado/erros';
import { nomeCompletoDaAba } from '../../compartilhado/terminais/aba';
import type { AbaDoEditor, EstadoDoEditor } from '../editor/estado-do-editor';
import type { SalvamentoAutomatico } from '../editor/salvamento-automatico';
import type { RetratoDosTerminais } from '../terminal/estado-dos-terminais';

/**
 * O que está sendo fechado. `remover`: "Remover da lista" do projeto indisponível (R-14.7), pelas mesmas regras. `workspace`
 * (F-17, R-17.15): o workspace e todos os projetos dele, numa confirmação única que sempre aparece, com as pendências de todos.
 */
export type AlvoDoFechamento =
  | { tipo: 'mimic' }
  | { tipo: 'projeto'; projetoId: string; acao: 'fechar' | 'remover' }
  | { tipo: 'workspace'; workspaceId: string; nome: string; projetoIds: readonly string[] };

/** Por que a aba está na lista: o que o salvamento automático não grava, ou não gravou (R-14.2). */
export type MotivoDaPendencia =
  | { tipo: 'nao-salvo' | 'conflito' | 'apagado' | 'desfez' | 'recuperado' | 'gravando' }
  /** A última gravação falhou: o código do motivo (R-03.10). */
  | { tipo: 'falha'; codigo: CodigoComMotivo };

export interface ArquivoPendente {
  abaId: string;
  nome: string;
  motivo: MotivoDaPendencia;
}

export interface TerminalPendente {
  id: string;
  nome: string;
}

export interface PendenciasDoProjeto {
  projetoId: string;
  nome: string;
  arquivos: ArquivoPendente[];
  terminais: TerminalPendente[];
}

/** A pergunta que antecede sobrescrever o disco ou recriar o arquivo de uma aba, dentro de "Salvar tudo e fechar" (R-14.3). */
export interface ConfirmacaoDeAba {
  abaId: string;
  nome: string;
  tipo: 'sobrescrever' | 'recriar';
}

/** O diálogo de fechamento na tela. */
export interface DialogoDeFechamento {
  alvo: AlvoDoFechamento;
  projetos: PendenciasDoProjeto[];
  /** `salvando`: "Salvar tudo e fechar" está gravando; as ações ficam indisponíveis. */
  fase: 'perguntando' | 'salvando' | 'confirmando';
  confirmacao: ConfirmacaoDeAba | null;
  /** "Salvar tudo e fechar" não gravou tudo e nada foi fechado (R-14.3): `projetos` mostra o que sobrou, com o motivo. */
  naoSalvou: boolean;
}

export type RespostaDoFechamento = 'salvar-tudo' | 'sem-salvar' | 'cancelar';

export interface DependenciasDoCoordenador {
  editor: Pick<EstadoDoEditor, 'obter' | 'aba' | 'salvar' | 'esperarGravacoes'>;
  automatico: Pick<SalvamentoAutomatico, 'ligado' | 'gravarTodas' | 'gravarDoProjeto'>;
  terminais(): RetratoDosTerminais;
  /** Os projetos da barra, na ordem dela. */
  projetos(): ReadonlyArray<{ id: string; nome: string }>;
  /** Fecha de fato: confirma ao principal (Mimic) ou chama a ação do projeto. `true` se fechou. */
  executar(alvo: AlvoDoFechamento): Promise<boolean>;
  /** Resolve depois de `ms` (o limite da espera silenciosa). */
  esperar?(ms: number): Promise<void>;
  limiteDaEsperaMs?: number;
}

export interface CoordenadorDoFechamento {
  /** O diálogo na tela, ou `null`; o mesmo objeto enquanto nada muda (para `useSyncExternalStore`). */
  obter(): DialogoDeFechamento | null;
  assinar(ouvinte: () => void): () => void;
  /** Pede o fechamento. Resolve quando ele termina: `true` se fechou; `false` se foi cancelado, abortado ou se já havia outro pedido em andamento. */
  pedir(alvo: AlvoDoFechamento): Promise<boolean>;
  /** A resposta da pessoa no diálogo. */
  responder(resposta: RespostaDoFechamento): void;
  /** A resposta à pergunta de sobrescrever ou recriar; `false` volta à lista sem fechar nada. */
  confirmarAba(sim: boolean): void;
}

const esperarDeVerdade = (ms: number) => new Promise<void>((resolver) => setTimeout(resolver, ms));

/** Por que a aba suja está pendente, do mais grave para o menos (a mesma ordem das faixas da aba). */
export function motivoDaAba(aba: AbaDoEditor): MotivoDaPendencia {
  if (aba.salvando) return { tipo: 'gravando' };
  if (aba.apagada) return { tipo: 'apagado' };
  if (aba.conflito) return { tipo: 'conflito' };
  if (aba.desfezExterna) return { tipo: 'desfez' };
  if (aba.falha !== null) return { tipo: 'falha', codigo: aba.falha };
  if (aba.recuperada) return { tipo: 'recuperado' };
  return { tipo: 'nao-salvo' };
}

/** As pendências do alvo (R-14.2), por projeto, na ordem da barra: abas não salvas e terminais em execução (D-061). */
export function coletarPendencias(
  alvo: AlvoDoFechamento,
  fontes: { abas: ReadonlyMap<string, { abas: readonly AbaDoEditor[] }>; terminais: RetratoDosTerminais; projetos: ReadonlyArray<{ id: string; nome: string }> },
): PendenciasDoProjeto[] {
  const pendencias: PendenciasDoProjeto[] = [];
  for (const projeto of fontes.projetos) {
    if (alvo.tipo === 'projeto' && alvo.projetoId !== projeto.id) continue;
    if (alvo.tipo === 'workspace' && !alvo.projetoIds.includes(projeto.id)) continue;
    const arquivos = (fontes.abas.get(projeto.id)?.abas ?? []).filter((aba) => aba.tipo === 'texto' && aba.suja).map((aba): ArquivoPendente => ({ abaId: aba.id, nome: aba.nome, motivo: motivoDaAba(aba) }));
    const terminais = (fontes.terminais.porProjeto.get(projeto.id)?.abas ?? [])
      .filter((aba) => aba.emExecucao && aba.estado === 'vivo')
      .map((aba): TerminalPendente => ({ id: aba.id, nome: nomeCompletoDaAba(aba, aba.titulo) }));
    if (arquivos.length > 0 || terminais.length > 0) pendencias.push({ projetoId: projeto.id, nome: projeto.nome, arquivos, terminais });
  }
  return pendencias;
}

export function criarCoordenadorDoFechamento(deps: DependenciasDoCoordenador): CoordenadorDoFechamento {
  const esperar = deps.esperar ?? esperarDeVerdade;
  const limiteMs = deps.limiteDaEsperaMs ?? LIMITE_DA_ESPERA_AO_FECHAR_MS;
  const ouvintes = new Set<() => void>();
  let dialogo: DialogoDeFechamento | null = null;
  /** Quem espera o fim do pedido que está no diálogo. */
  let concluir: ((fechou: boolean) => void) | null = null;
  /** Quem espera a resposta da pergunta de sobrescrever ou recriar. */
  let responderConfirmacao: ((sim: boolean) => void) | null = null;
  /** Um pedido de cada vez: o segundo, enquanto o primeiro corre ou pergunta, não abre outro diálogo. */
  let emAndamento = false;

  const mudar = (novo: DialogoDeFechamento | null): void => {
    dialogo = novo;
    for (const ouvinte of [...ouvintes]) ouvinte();
  };

  const coletar = (alvo: AlvoDoFechamento): PendenciasDoProjeto[] => coletarPendencias(alvo, { abas: deps.editor.obter().porProjeto, terminais: deps.terminais(), projetos: deps.projetos() });

  const terminar = (fechou: boolean): void => {
    const resolver = concluir;
    concluir = null;
    emAndamento = false;
    mudar(null);
    resolver?.(fechou);
  };

  const executar = async (alvo: AlvoDoFechamento): Promise<boolean> => {
    try {
      return await deps.executar(alvo);
    } catch {
      return false;
    }
  };

  /** "Salvar tudo e fechar" (R-14.3). Devolve `true` se tudo ficou gravado. */
  const salvarTudo = async (alvo: AlvoDoFechamento): Promise<'salvou' | 'falhou' | 'desistiu'> => {
    const sujas = (): AbaDoEditor[] =>
      coletar(alvo)
        .flatMap((p) => p.arquivos)
        .map((arquivo) => deps.editor.aba(arquivo.abaId))
        .filter((aba): aba is AbaDoEditor => aba !== undefined && aba.suja);
    // Primeiro as que gravam sem pergunta. A gravação é a comum (confere o disco): a que descobrir aqui que o disco mudou
    // ou que o arquivo sumiu cai na pergunta logo abaixo.
    await Promise.all(
      sujas()
        .filter((aba) => !aba.conflito && !aba.apagada)
        .map((aba) => deps.editor.salvar(aba.id).catch(() => false)),
    );
    // Em conflito ou apagada no disco: só depois da confirmação própria de cada uma (R-14.3), uma de cada vez.
    const perguntadas = new Set<string>();
    for (let aba = sujas().find((a) => (a.conflito || a.apagada) && !perguntadas.has(a.id)); aba !== undefined; aba = sujas().find((a) => (a.conflito || a.apagada) && !perguntadas.has(a.id))) {
      perguntadas.add(aba.id);
      const modo: ModoDeSalvar = aba.apagada ? 'recriar' : 'sobrescrever';
      const sim = await new Promise<boolean>((resolver) => {
        responderConfirmacao = resolver;
        mudar({ alvo, projetos: coletar(alvo), fase: 'confirmando', confirmacao: { abaId: aba.id, nome: aba.nome, tipo: modo === 'recriar' ? 'recriar' : 'sobrescrever' }, naoSalvou: false });
      });
      responderConfirmacao = null;
      if (!sim) return 'desistiu';
      mudar({ alvo, projetos: coletar(alvo), fase: 'salvando', confirmacao: null, naoSalvou: false });
      await deps.editor.salvar(aba.id, modo).catch(() => false);
    }
    return sujas().length === 0 ? 'salvou' : 'falhou';
  };

  return {
    obter: () => dialogo,

    assinar(ouvinte) {
      ouvintes.add(ouvinte);
      return () => {
        ouvintes.delete(ouvinte);
      };
    },

    async pedir(alvo) {
      if (emAndamento) return false;
      emAndamento = true;
      // R-14.1: com o salvamento automático ligado, grava antes, em silêncio, o que ele pode gravar. R-14.5: o que já estava
      // sendo gravado (Ctrl+S, a contagem que venceu) é esperado. Com limite (D-140): disco que não responde não segura o
      // fechamento sem dizer nada; a aba que não terminou aparece no diálogo como "gravação em andamento".
      const silencio = (async () => {
        if (deps.automatico.ligado()) {
          if (alvo.tipo === 'mimic') await deps.automatico.gravarTodas();
          else if (alvo.tipo === 'projeto') await deps.automatico.gravarDoProjeto(alvo.projetoId);
          else for (const projetoId of alvo.projetoIds) await deps.automatico.gravarDoProjeto(projetoId);
        }
        await deps.editor.esperarGravacoes();
      })().catch(() => undefined);
      await Promise.race([silencio, esperar(limiteMs)]);

      const projetos = coletar(alvo);
      // R-17.15: fechar o workspace sempre pergunta, uma vez só, mesmo sem pendência.
      if (projetos.length === 0 && alvo.tipo !== 'workspace') {
        const fechou = await executar(alvo);
        emAndamento = false;
        return fechou;
      }
      return new Promise<boolean>((resolver) => {
        concluir = resolver;
        mudar({ alvo, projetos, fase: 'perguntando', confirmacao: null, naoSalvou: false });
      });
    },

    responder(resposta) {
      const atual = dialogo;
      if (atual === null || atual.fase !== 'perguntando') return;
      const { alvo } = atual;
      if (resposta === 'cancelar') {
        terminar(false);
        return;
      }
      if (resposta === 'sem-salvar') {
        // "Fechar sem salvar" e "Encerrar e fechar": o texto não salvo é descartado e os terminais são encerrados pelo principal.
        mudar({ ...atual, fase: 'salvando' });
        void executar(alvo).then((fechou) => {
          // O principal recusou (o projeto não fecha, por exemplo): o aviso é dele; aqui só não fica um diálogo travado.
          terminar(fechou);
        });
        return;
      }
      mudar({ ...atual, fase: 'salvando', naoSalvou: false });
      void salvarTudo(alvo).then(async (resultado) => {
        if (resultado === 'salvou') {
          const fechou = await executar(alvo);
          terminar(fechou);
          return;
        }
        // R-14.3: qualquer gravação que falhe aborta o fechamento, e o diálogo mostra qual (a lista de agora, com o motivo).
        // Quem desistiu na pergunta de sobrescrever volta à lista, sem a marca de falha.
        const projetos = coletar(alvo);
        if (projetos.length === 0) {
          // Tudo ficou limpo por outro caminho (a aba foi recarregada por fora, por exemplo) e não há terminal: fecha.
          const fechou = await executar(alvo);
          terminar(fechou);
          return;
        }
        mudar({ alvo, projetos, fase: 'perguntando', confirmacao: null, naoSalvou: resultado === 'falhou' });
      });
    },

    confirmarAba(sim) {
      responderConfirmacao?.(sim);
    },
  };
}
