// Armazém das abas do editor na interface (F-03): as abas de cada projeto aberto (R-03.1), a aba ativa de cada projeto, o
// `EditorState` de cada aba de texto (texto, cursor e histórico de desfazer, que por isso sobrevivem à troca de aba e de
// projeto, R-03.3) e a gravação (R-03.6, R-03.10). Guardado pela sessão da página. Sem React e sem `window`: a porta com o
// principal e a fábrica do estado do CodeMirror são injetadas, para testar sem Electron.
//
// O que é da aba e muda pouco (nome, suja, falha) fica no retrato, que redesenha as abas e a barra de status. O
// `EditorState` muda a cada tecla e fica fora do retrato: quem precisa dele (a barra de status, para linha e coluna) assina
// `assinarTexto`.
import type { EditorState, Text } from '@codemirror/state';
import type { ArquivoAberto, ArquivoSalvo, FimDeLinha, MotivoDeSomenteLeitura, VersaoDoDisco } from '../../compartilhado/editor/contrato';
import type { CodigoComMotivo, CodigoErro, Resultado } from '../../compartilhado/erros';
import { abaVizinha } from '../../compartilhado/terminais/aba';
import { detectarIndentacao, INDENTACAO_PADRAO, type Indentacao } from './indentacao';
import { linguagemDoArquivo, type IdDeLinguagem } from './linguagens';

type Arquivo = { projetoId: string; pastaId: string; relativo: string };

/** A porta por onde o armazém fala com o principal: a mesma forma dos canais `editor.*` (planos/06-editor-contrato.md). */
export interface PortaDoEditor {
  abrir(e: Arquivo): Promise<Resultado<ArquivoAberto>>;
  salvar(e: Arquivo & { texto: string; base: VersaoDoDisco }): Promise<Resultado<ArquivoSalvo>>;
  fechar(e: Arquivo): Promise<Resultado<null>>;
}

/** Quem monta o `EditorState` de uma aba de texto (`extensoes.ts`); injetado para o armazém não depender do DOM. */
export type FabricaDeEstado = (opcoes: { texto: string; nome: string; linguagem: IdDeLinguagem; indentacao: Indentacao; somenteLeitura: boolean }) => EditorState;

export interface AbaDoEditor {
  /** Identidade da aba na página (não é o caminho: a aba de um arquivo fechado e reaberto é outra). */
  id: string;
  projetoId: string;
  pastaId: string;
  /** Relativo do arquivo real, como `editor.abrir` devolveu: é o que vai em salvar, fechar e copiar caminho. */
  relativo: string;
  /** Identidade do arquivo no projeto: a mesma chave é a mesma aba (R-03.1, CA-02.8). */
  chave: string;
  nome: string;
  /** `nao-exibivel`: arquivo binário, aba sem editor (R-03.5). */
  tipo: 'texto' | 'nao-exibivel';
  somenteLeitura: MotivoDeSomenteLeitura | null;
  codificacao: 'utf-8' | 'nao-suportada';
  bom: boolean;
  fimDeLinha: FimDeLinha;
  misto: boolean;
  linguagem: IdDeLinguagem;
  indentacao: Indentacao;
  /** O texto da aba é diferente do último lido ou gravado (R-03.7). */
  suja: boolean;
  salvando: boolean;
  /** "Falha ao salvar" (R-03.10): o código do motivo da última gravação que falhou; some quando uma gravação dá certo. */
  falha: CodigoComMotivo | null;
  /**
   * O disco não é mais a base da aba e nada foi gravado (`CONFLITO_DISCO`, CA-03.7). Nesta fatia a aba só guarda o estado
   * e mostra a faixa simples; a fatia 07 pendura aqui "Recarregar do disco", "Manter minha versão" e o sobrescrever.
   */
  conflito: boolean;
}

export interface AbasDeUmProjeto {
  abas: readonly AbaDoEditor[];
  ativaId: string | null;
}

export interface RetratoDoEditor {
  porProjeto: ReadonlyMap<string, AbasDeUmProjeto>;
}

/** O que `abrir` devolve: a aba (nova ou a que já existia), o arquivo grande demais (sem aba) ou o código da falha. */
export type ResultadoDeAbrir = { tipo: 'aba'; abaId: string } | { tipo: 'grande-demais'; relativo: string } | { tipo: 'falha'; codigo: CodigoErro };

export interface EstadoDoEditor {
  /** O retrato atual; o mesmo objeto enquanto nada muda (para `useSyncExternalStore`). */
  obter(): RetratoDoEditor;
  doProjeto(projetoId: string): AbasDeUmProjeto;
  aba(abaId: string): AbaDoEditor | undefined;
  assinar(ouvinte: () => void): () => void;
  /** Avisado a cada mudança de qualquer `EditorState` (digitação, cursor, busca). */
  assinarTexto(ouvinte: () => void): () => void;
  /** Abre o arquivo (ou ativa a aba que já o tem) e a torna a ativa do projeto. */
  abrir(projeto: { id: string; pastaId: string }, relativo: string): Promise<ResultadoDeAbrir>;
  ativar(projetoId: string, abaId: string): void;
  /** Ctrl+Tab (1) e Ctrl+Shift+Tab (-1), na ordem visual, dando a volta (R-03.11); devolve a aba que ficou ativa. */
  ativarVizinha(projetoId: string, sentido: 1 | -1): string | null;
  /** Fecha sem perguntar (quem chama já decidiu o que fazer com o texto): a vizinha da direita fica ativa (R-03.11). */
  fechar(abaId: string): void;
  /** O `EditorState` da aba de texto; `undefined` na aba não exibível. */
  estadoDe(abaId: string): EditorState | undefined;
  /** O editor aplicou uma transação: guarda o estado novo e recalcula se a aba está suja. */
  receberEstado(abaId: string, estado: EditorState): void;
  /** A rolagem da aba ao sair da tela (o que `EditorView.scrollSnapshot()` devolve), para voltar a ela. */
  guardarRolagem(abaId: string, rolagem: unknown): void;
  rolagemDe(abaId: string): unknown;
  /**
   * Grava a aba (Ctrl+S, "Tentar de novo"). Uma gravação por vez por aba: pedida durante outra, espera e grava de novo o
   * texto daquele momento. Resolve quando não há mais gravação da aba em andamento; `true` se a aba ficou limpa.
   */
  salvar(abaId: string): Promise<boolean>;
  /** O projeto saiu da barra: as abas dele somem (o principal solta os arquivos sozinho). */
  esquecer(projetoId: string): void;
}

const VAZIO: AbasDeUmProjeto = { abas: [], ativaId: null };

/** O nome do arquivo: o último trecho do relativo (que usa `\`). */
export function nomeDoRelativo(relativo: string): string {
  return relativo.slice(Math.max(relativo.lastIndexOf('\\'), relativo.lastIndexOf('/')) + 1);
}

export function criarEstadoDoEditor(porta: PortaDoEditor, fabrica: FabricaDeEstado): EstadoDoEditor {
  let retrato: RetratoDoEditor = { porProjeto: new Map() };
  const ouvintes = new Set<() => void>();
  const ouvintesDoTexto = new Set<() => void>();
  const estados = new Map<string, EditorState>();
  /** O texto do disco de cada aba: o lido ao abrir ou o da última gravação que deu certo. */
  const salvos = new Map<string, Text>();
  /** A base do disco de cada aba (D-048): devolvida sem mexer em `editor.salvar`. */
  const bases = new Map<string, VersaoDoDisco>();
  const rolagens = new Map<string, unknown>();
  /** Gravação em andamento por aba, e se outra foi pedida enquanto isso. */
  const gravando = new Map<string, Promise<boolean>>();
  const gravarDeNovo = new Set<string>();
  let contador = 0;

  const avisar = (lista: Set<() => void>): void => {
    for (const ouvinte of [...lista]) ouvinte();
  };

  const trocarProjeto = (projetoId: string, novo: AbasDeUmProjeto | null): void => {
    const porProjeto = new Map(retrato.porProjeto);
    if (novo === null || novo.abas.length === 0) porProjeto.delete(projetoId);
    else porProjeto.set(projetoId, novo);
    retrato = { porProjeto };
    avisar(ouvintes);
  };

  const achar = (abaId: string): AbaDoEditor | undefined => {
    for (const { abas } of retrato.porProjeto.values()) {
      const aba = abas.find((a) => a.id === abaId);
      if (aba) return aba;
    }
    return undefined;
  };

  const trocarAba = (abaId: string, parcial: Partial<AbaDoEditor>): void => {
    const aba = achar(abaId);
    if (!aba) return;
    const doProjeto = retrato.porProjeto.get(aba.projetoId)!;
    trocarProjeto(aba.projetoId, { ...doProjeto, abas: doProjeto.abas.map((a) => (a.id === abaId ? { ...a, ...parcial } : a)) });
  };

  const limpar = (abaId: string): void => {
    estados.delete(abaId);
    salvos.delete(abaId);
    bases.delete(abaId);
    rolagens.delete(abaId);
    gravarDeNovo.delete(abaId);
  };

  /** Uma gravação: manda o texto de agora com a base de agora e aplica a resposta (planos/06-editor-contrato.md, "Editar e salvar"). */
  const gravar = async (abaId: string): Promise<boolean> => {
    const aba = achar(abaId);
    const estado = estados.get(abaId);
    const base = bases.get(abaId);
    if (!aba || !estado || !base || aba.somenteLeitura !== null) return false;
    // O texto enviado: guardado para comparar na volta (CA-03.10: o que foi digitado durante a gravação continua não salvo).
    const enviado = estado.doc;
    trocarAba(abaId, { salvando: true });
    let resposta: Resultado<ArquivoSalvo>;
    try {
      resposta = await porta.salvar({ projetoId: aba.projetoId, pastaId: aba.pastaId, relativo: aba.relativo, texto: enviado.toString(), base });
    } catch {
      resposta = { ok: false, erro: { codigo: 'INESPERADO', mensagem: '' } };
    }
    // A aba fechou durante a gravação: não há mais o que atualizar.
    if (!achar(abaId)) return false;
    if (resposta.ok) {
      const { versao, bom, fimDeLinha, misto } = resposta.valor;
      bases.set(abaId, versao);
      salvos.set(abaId, enviado);
      const suja = !(estados.get(abaId)?.doc.eq(enviado) ?? true);
      trocarAba(abaId, { salvando: false, suja, falha: null, conflito: false, bom, fimDeLinha, misto });
      return !suja;
    }
    const codigo = resposta.erro.codigo;
    if (codigo === 'CONFLITO_DISCO') trocarAba(abaId, { salvando: false, conflito: true, falha: null });
    else trocarAba(abaId, { salvando: false, falha: codigo });
    return false;
  };

  return {
    obter: () => retrato,
    doProjeto: (projetoId) => retrato.porProjeto.get(projetoId) ?? VAZIO,
    aba: achar,

    assinar(ouvinte) {
      ouvintes.add(ouvinte);
      return () => {
        ouvintes.delete(ouvinte);
      };
    },

    assinarTexto(ouvinte) {
      ouvintesDoTexto.add(ouvinte);
      return () => {
        ouvintesDoTexto.delete(ouvinte);
      };
    },

    async abrir(projeto, relativo) {
      let resposta: Resultado<ArquivoAberto>;
      try {
        resposta = await porta.abrir({ projetoId: projeto.id, pastaId: projeto.pastaId, relativo });
      } catch {
        return { tipo: 'falha', codigo: 'INESPERADO' };
      }
      if (!resposta.ok) return { tipo: 'falha', codigo: resposta.erro.codigo };
      const aberto = resposta.valor;
      if (aberto.tipo === 'grande-demais') return { tipo: 'grande-demais', relativo: aberto.relativo };
      const atual = retrato.porProjeto.get(projeto.id) ?? VAZIO;
      // R-03.1: o mesmo arquivo real abre em uma aba só (a resposta é descartada, sem `editor.fechar`).
      const existente = atual.abas.find((a) => a.chave === aberto.chave && a.pastaId === projeto.pastaId);
      if (existente) {
        if (atual.ativaId !== existente.id) trocarProjeto(projeto.id, { ...atual, ativaId: existente.id });
        return { tipo: 'aba', abaId: existente.id };
      }
      const id = `aba-${++contador}`;
      const nome = nomeDoRelativo(aberto.relativo);
      const linguagem = linguagemDoArquivo(nome);
      let aba: AbaDoEditor = {
        id,
        projetoId: projeto.id,
        pastaId: projeto.pastaId,
        relativo: aberto.relativo,
        chave: aberto.chave,
        nome,
        tipo: 'nao-exibivel',
        somenteLeitura: null,
        codificacao: 'utf-8',
        bom: false,
        fimDeLinha: 'LF',
        misto: false,
        linguagem,
        indentacao: INDENTACAO_PADRAO,
        suja: false,
        salvando: false,
        falha: null,
        conflito: false,
      };
      if (aberto.tipo === 'texto') {
        const indentacao = detectarIndentacao(aberto.texto.split('\n', 2_001));
        const estado = fabrica({ texto: aberto.texto, nome, linguagem, indentacao, somenteLeitura: aberto.somenteLeitura !== null });
        estados.set(id, estado);
        salvos.set(id, estado.doc);
        bases.set(id, aberto.versao);
        const { somenteLeitura, codificacao, bom, fimDeLinha, misto } = aberto;
        aba = { ...aba, tipo: 'texto', somenteLeitura, codificacao, bom, fimDeLinha, misto, indentacao };
      }
      trocarProjeto(projeto.id, { abas: [...atual.abas, aba], ativaId: id });
      return { tipo: 'aba', abaId: id };
    },

    ativar(projetoId, abaId) {
      const atual = retrato.porProjeto.get(projetoId);
      if (!atual || atual.ativaId === abaId || !atual.abas.some((a) => a.id === abaId)) return;
      trocarProjeto(projetoId, { ...atual, ativaId: abaId });
    },

    ativarVizinha(projetoId, sentido) {
      const atual = retrato.porProjeto.get(projetoId);
      if (!atual) return null;
      const destino = abaVizinha(
        atual.abas.map((a) => a.id),
        atual.ativaId,
        sentido,
      );
      if (destino !== null && destino !== atual.ativaId) trocarProjeto(projetoId, { ...atual, ativaId: destino });
      return destino;
    },

    fechar(abaId) {
      const aba = achar(abaId);
      if (!aba) return;
      const atual = retrato.porProjeto.get(aba.projetoId)!;
      const posicao = atual.abas.findIndex((a) => a.id === abaId);
      const abas = atual.abas.filter((a) => a.id !== abaId);
      // A vizinha da direita ocupa a posição da que saiu; fechando a última, a que ficou por último.
      const ativaId = atual.ativaId === abaId ? (abas[Math.min(posicao, abas.length - 1)]?.id ?? null) : atual.ativaId;
      limpar(abaId);
      trocarProjeto(aba.projetoId, { abas, ativaId });
      // Só a aba de texto está na lista de abertos do principal; soltar o que não está lá também não é erro.
      void porta.fechar({ projetoId: aba.projetoId, pastaId: aba.pastaId, relativo: aba.relativo }).catch(() => undefined);
    },

    estadoDe: (abaId) => estados.get(abaId),

    receberEstado(abaId, estado) {
      const anterior = estados.get(abaId);
      if (anterior === undefined || anterior === estado) return;
      estados.set(abaId, estado);
      if (anterior.doc !== estado.doc) {
        const suja = !estado.doc.eq(salvos.get(abaId) ?? estado.doc);
        if (achar(abaId)?.suja !== suja) trocarAba(abaId, { suja });
      }
      avisar(ouvintesDoTexto);
    },

    guardarRolagem(abaId, rolagem) {
      if (estados.has(abaId)) rolagens.set(abaId, rolagem);
    },
    rolagemDe: (abaId) => rolagens.get(abaId),

    salvar(abaId) {
      const emAndamento = gravando.get(abaId);
      if (emAndamento) {
        gravarDeNovo.add(abaId);
        return emAndamento;
      }
      const promessa = (async () => {
        let limpa = await gravar(abaId);
        // Pedida outra durante a gravação: grava o texto de agora, com a base que a anterior deixou.
        while (gravarDeNovo.delete(abaId)) limpa = await gravar(abaId);
        gravando.delete(abaId);
        return limpa;
      })();
      gravando.set(abaId, promessa);
      return promessa;
    },

    esquecer(projetoId) {
      const atual = retrato.porProjeto.get(projetoId);
      if (!atual) return;
      for (const aba of atual.abas) limpar(aba.id);
      trocarProjeto(projetoId, null);
    },
  };
}
