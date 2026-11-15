// Armazém das abas do editor na interface (F-03): as abas de cada projeto aberto (R-03.1), a aba ativa de cada projeto, o
// `EditorState` de cada aba de texto (texto, cursor e histórico de desfazer, que por isso sobrevivem à troca de aba e de
// projeto, R-03.3), a gravação (R-03.6, R-03.10) e o que acontece quando o arquivo muda no disco por fora (R-03.8) ou é
// apagado (R-03.9). Guardado pela sessão da página. Sem React e sem `window`: a porta com o principal, a fábrica do estado do
// CodeMirror e a montagem da recarga são injetadas, para testar sem Electron.
//
// O que é da aba e muda pouco (nome, suja, falha) fica no retrato, que redesenha as abas e a barra de status. O
// `EditorState` muda a cada tecla e fica fora do retrato: quem precisa dele (a barra de status, para linha e coluna) assina
// `assinarTexto`.
import type { EditorState, Text, TransactionSpec } from '@codemirror/state';
import type {
  ArquivoAberto,
  ArquivoSalvo,
  AtributosParaRecriar,
  CopiaDeRecuperacao,
  FimDeLinha,
  ModoDeSalvar,
  MotivoDeSomenteLeitura,
  MudancaNoDisco,
  TextoAberto,
  VersaoDoDisco,
} from '../../compartilhado/editor/contrato';
import type { CodigoComMotivo, CodigoErro, Resultado } from '../../compartilhado/erros';
import { abaVizinha } from '../../compartilhado/terminais/aba';
import { PASTA_DAS_BIBLIOTECAS } from '../../compartilhado/linguagem/contrato';
import { CONFIGURACOES, PROBLEMAS } from '../../compartilhado/textos';
import { detectarIndentacao, INDENTACAO_PADRAO, type Indentacao } from './indentacao';
import { linguagemDoArquivo, type IdDeLinguagem } from './linguagens';

type Arquivo = { projetoId: string; pastaId: string; relativo: string };

/** A porta por onde o armazém fala com o principal: a mesma forma dos canais `editor.*` (planos/06-editor-contrato.md). */
export interface PortaDoEditor {
  abrir(e: Arquivo): Promise<Resultado<ArquivoAberto>>;
  /** Lê de novo o arquivo de uma aba; o que volta é a base nova dela (R-03.8). */
  recarregar(e: Arquivo): Promise<Resultado<ArquivoAberto>>;
  salvar(e: Arquivo & { texto: string; base: VersaoDoDisco; modo?: ModoDeSalvar; atributos?: AtributosParaRecriar }): Promise<Resultado<ArquivoSalvo>>;
  fechar(e: Arquivo): Promise<Resultado<null>>;
}

/**
 * Quem monta o `EditorState` de uma aba de texto (`extensoes.ts`); injetado para o armazém não depender do DOM. `arquivo` é
 * a identidade do arquivo da aba: a inteligência de linguagem (F-15) monta com ela o endereço do documento.
 */
export type FabricaDeEstado = (opcoes: { texto: string; nome: string; linguagem: IdDeLinguagem; indentacao: Indentacao; somenteLeitura: boolean; arquivo: Arquivo }) => EditorState;

/**
 * Quem monta a transação que troca o texto da aba pelo do disco (`extensoes.ts`): um passo próprio do histórico de desfazer,
 * com o cursor na mesma linha e coluna se ainda existirem, senão no fim do arquivo (R-03.8).
 */
export type MontadorDeRecarga = (estado: EditorState, texto: string) => TransactionSpec;

/** O editor que está na tela mostrando uma aba: o que muda nessa aba passa por ele, para tela e armazém não divergirem. */
export interface VistaDoEditor {
  abaId: string;
  /** Aplica a recarga na tela, mantendo a primeira linha visível (R-03.8). */
  recarregar(transacao: TransactionSpec): void;
  /** O estado da aba foi trocado por inteiro (passou a somente leitura, por exemplo). */
  trocarEstado(estado: EditorState): void;
  /** Uma transação que não é da pessoa na aba da tela (os problemas vindos do servidor de linguagem, por exemplo). */
  despachar(transacao: TransactionSpec): void;
}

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
  /**
   * `nao-exibivel`: aba sem editor (R-03.5). `configuracoes`: a aba especial das configurações do Mimic (R-08.5), sem arquivo.
   * `problemas`: a lista "Problemas" do projeto (R-15.2, R-15.16), também sem arquivo. `referencias`: a lista "Referências de
   * <símbolo>" (R-15.19), uma por projeto, sem arquivo.
   */
  tipo: 'texto' | 'nao-exibivel' | 'configuracoes' | 'problemas' | 'referencias';
  /** Por que a aba não exibe o arquivo: binário, ou grande demais depois de uma recarga (R-03.5 reaplicada). */
  naoExibivel: 'binario' | 'grande-demais' | null;
  /** `biblioteca`: arquivo da pasta virtual das bibliotecas do Mimic (R-15.14, D-230), que nunca é gravado. */
  somenteLeitura: MotivoDeSomenteLeitura | 'biblioteca' | null;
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
  /** O disco não é mais a base da aba e o texto dela não foi gravado (R-03.8, D-056). Só sai por "Recarregar do disco" ou sobrescrevendo. */
  conflito: boolean;
  /** Em conflito, a pessoa escolheu "Manter minha versão": a faixa muda e Ctrl+S pergunta se sobrescreve. */
  manteve: boolean;
  /** O arquivo foi apagado, renomeado ou movido por fora (R-03.9, D-057): a aba guarda o texto e só Ctrl+S confirmado recria. */
  apagada: boolean;
  /** A pessoa desfez uma recarga vinda do disco (R-03.8): suja e sem salvamento automático até Ctrl+S. */
  desfezExterna: boolean;
  /** O texto veio de uma cópia de recuperação (R-13.2): suja e sem salvamento automático até Ctrl+S, mesmo que volte a ser igual ao disco. */
  recuperada: boolean;
  /** A aba de Markdown está na visualização, e não no código (R-11.1). É da aba: vale ao trocar de aba e de projeto (R-11.2). */
  previa: boolean;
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
  /** As abas de arquivo do projeto, da que esteve ativa por último para a mais antiga (R-12.3: o campo vazio de "abrir pelo nome"). */
  recentes(projetoId: string): readonly AbaDoEditor[];
  aba(abaId: string): AbaDoEditor | undefined;
  assinar(ouvinte: () => void): () => void;
  /** Avisado a cada mudança de qualquer `EditorState` (digitação, cursor, busca). */
  assinarTexto(ouvinte: () => void): () => void;
  /** Avisado quando o texto de uma aba muda (é o que reinicia a contagem do salvamento automático, R-08.1). */
  assinarEdicao(ouvinte: (abaId: string) => void): () => void;
  /**
   * Abre o arquivo (ou acha a aba que já o tem) e a torna a ativa do projeto; com `ativar: false` (o aplicador de edições,
   * R-15.12), a aba nova entra no fim da barra sem mudar a ativa.
   */
  abrir(projeto: { id: string; pastaId: string }, relativo: string, opcoes?: { ativar?: boolean }): Promise<ResultadoDeAbrir>;
  /** Abre (ou ativa) a aba somente leitura de uma biblioteca do Mimic com o texto dado (R-15.14, D-230); devolve a aba. */
  abrirBiblioteca(projetoId: string, relativo: string, texto: string): string;
  /** Abre (ou ativa) a aba "Referências de <símbolo>" do projeto (R-15.19), com o nome dado; devolve a aba. */
  abrirReferencias(projeto: { id: string; pastaId: string }, nome: string): string;
  /**
   * Aplica na aba uma transação que muda o texto como edição (o aplicador de edições, formatar, R-15.12): pelo editor, se a
   * aba está na tela, senão direto no estado guardado; entra no histórico de desfazer da aba e conta como edição (suja,
   * salvamento automático). Devolve falso se a aba não tem estado de texto.
   */
  editar(abaId: string, montar: (estado: EditorState) => TransactionSpec): boolean;
  /** Abre (ou ativa) a aba das configurações do Mimic no projeto (R-08.5); devolve a aba. */
  abrirConfiguracoes(projeto: { id: string; pastaId: string }): string;
  /** Abre (ou ativa) a aba "Problemas" do projeto (R-15.2); devolve a aba. */
  abrirProblemas(projeto: { id: string; pastaId: string }): string;
  ativar(projetoId: string, abaId: string): void;
  /** Ctrl+Tab (1) e Ctrl+Shift+Tab (-1), na ordem visual, dando a volta (R-03.11); devolve a aba que ficou ativa. */
  ativarVizinha(projetoId: string, sentido: 1 | -1): string | null;
  /** Fecha sem perguntar (quem chama já decidiu o que fazer com o texto): a vizinha da direita fica ativa (R-03.11). */
  fechar(abaId: string): void;
  /** O `EditorState` da aba de texto; `undefined` nas abas sem editor. */
  estadoDe(abaId: string): EditorState | undefined;
  /** O editor aplicou uma transação: guarda o estado novo e recalcula se a aba está suja. */
  receberEstado(abaId: string, estado: EditorState): void;
  /** O editor que está na tela (ou `null` quando sai dela). */
  ligarVista(vista: VistaDoEditor | null): void;
  /** A aba que está na tela agora, se há uma. */
  abaNaTela(): string | null;
  /**
   * Aplica no estado da aba uma transação que não muda o texto (efeitos, como os problemas da F-15): pelo editor, se a aba
   * está na tela, senão direto no estado guardado. `montar` recebe o estado atual da aba.
   */
  transacionar(abaId: string, montar: (estado: EditorState) => TransactionSpec): void;
  /** A rolagem da aba ao sair da tela (o que `EditorView.scrollSnapshot()` devolve) e a primeira linha visível, para voltar a ela. */
  guardarRolagem(abaId: string, rolagem: unknown, linhaNoTopo?: number): void;
  rolagemDe(abaId: string): unknown;
  /** A primeira linha visível guardada (vale quando a rolagem guardada foi descartada por uma recarga fora da tela). */
  linhaNoTopoDe(abaId: string): number | undefined;
  /**
   * Grava a aba (Ctrl+S, "Tentar de novo", salvamento automático). Uma gravação por vez por aba: pedida durante outra,
   * espera e grava de novo o texto daquele momento. Resolve quando não há mais gravação da aba em andamento; `true` se a aba
   * ficou limpa. `modo`: `sobrescrever` (diálogo do conflito) e `recriar` (arquivo apagado), sempre por pedido da pessoa.
   */
  salvar(abaId: string, modo?: ModoDeSalvar): Promise<boolean>;
  /** O principal avisou que o arquivo de uma aba mudou no disco, sumiu ou voltou (R-03.8, R-03.9). */
  mudouNoDisco(mudanca: MudancaNoDisco): void;
  /** "Recarregar do disco": troca o texto da aba pelo do disco; entra no histórico de desfazer (D-056). */
  recarregar(abaId: string): Promise<void>;
  /** "Manter minha versão": a aba segue em conflito, suja e sem salvamento automático, com a outra faixa. */
  manterMinhaVersao(abaId: string): void;
  /** A base do disco da aba de texto (a que vai em `editor.salvar` e na cópia de recuperação). */
  baseDe(abaId: string): VersaoDoDisco | undefined;
  /** R-14.5: resolve quando as gravações em andamento neste momento terminam (as pedidas depois não contam). */
  esperarGravacoes(): Promise<void>;
  /**
   * "Recuperar" (R-13.2): reabre a aba com o texto da cópia, suja; em conflito se o disco não é mais a base da cópia
   * (CA-13.4). Nada é gravado no arquivo. Se o arquivo não abre mais como texto editável (sumiu, projeto indisponível, virou
   * binário), a aba nasce só da cópia, como apagada no disco ou em conflito. Devolve a aba.
   */
  recuperar(projeto: { id: string; pastaId: string }, copia: CopiaDeRecuperacao): Promise<string>;
  /** Ctrl+Shift+M e o botão da barra de abas (R-11.1): alterna a aba de Markdown entre código e visualização; devolve o modo novo. */
  alternarPrevia(abaId: string): boolean;
  /** O projeto saiu da barra: as abas dele somem (o principal solta os arquivos sozinho). */
  esquecer(projetoId: string): void;
}

const VAZIO: AbasDeUmProjeto = { abas: [], ativaId: null };

/** A identidade da aba das configurações: `:` não entra em nome de arquivo, então nunca é a chave de um arquivo. */
const CHAVE_DAS_CONFIGURACOES = ':configuracoes';
const CHAVE_DOS_PROBLEMAS = ':problemas';
const CHAVE_DAS_REFERENCIAS = ':referencias';

/** A aba é de uma biblioteca do Mimic (R-15.14): tem texto, mas o arquivo não é do projeto. */
export const abaDeBiblioteca = (aba: AbaDoEditor): boolean => aba.pastaId === PASTA_DAS_BIBLIOTECAS;

/**
 * A aba não tem arquivo do projeto (configurações, "Problemas", "Referências", biblioteca do Mimic): não recarrega, não grava,
 * não vai à árvore nem ao principal.
 */
export const abaSemArquivo = (aba: AbaDoEditor): boolean => aba.tipo === 'configuracoes' || aba.tipo === 'problemas' || aba.tipo === 'referencias' || abaDeBiblioteca(aba);

/** O nome do arquivo: o último trecho do relativo (que usa `\`). */
export function nomeDoRelativo(relativo: string): string {
  return relativo.slice(Math.max(relativo.lastIndexOf('\\'), relativo.lastIndexOf('/')) + 1);
}

/**
 * R-08.2: o salvamento automático só grava aba de texto suja, editável, que não está em conflito, não foi apagada no disco e
 * não é a de quem desfez uma alteração externa. (Recriar arquivo nunca: isso é do modo `recriar`, que ele não usa.)
 */
export function podeGravarSozinha(aba: AbaDoEditor | undefined): aba is AbaDoEditor {
  return aba !== undefined && aba.tipo === 'texto' && aba.suja && aba.somenteLeitura === null && !aba.conflito && !aba.apagada && !aba.desfezExterna && !aba.recuperada;
}

/**
 * A aba pode ser vista como Markdown formatado (R-11.1): arquivo `.md` ou `.markdown` aberto como texto. Documento acima de
 * 5 MiB não tem visualização (R-11.6): ele abre somente leitura pelo motivo `grande`.
 */
export function podeVisualizar(aba: AbaDoEditor | null | undefined): aba is AbaDoEditor {
  return aba !== null && aba !== undefined && aba.tipo === 'texto' && aba.linguagem === 'markdown' && aba.somenteLeitura !== 'grande';
}

/** A aba tem algo que merece a marca de alerta mesmo inativa (R-03.7): falha ao salvar, conflito ou arquivo apagado. */
export const abaEmAlerta = (aba: AbaDoEditor): boolean => aba.conflito || aba.apagada || aba.falha !== null;

export function criarEstadoDoEditor(porta: PortaDoEditor, fabrica: FabricaDeEstado, montarRecarga: MontadorDeRecarga): EstadoDoEditor {
  let retrato: RetratoDoEditor = { porProjeto: new Map() };
  const ouvintes = new Set<() => void>();
  const ouvintesDoTexto = new Set<() => void>();
  const ouvintesDeEdicao = new Set<(abaId: string) => void>();
  const estados = new Map<string, EditorState>();
  /** O texto do disco de cada aba: o lido ao abrir ou recarregar, ou o da última gravação que deu certo. */
  const salvos = new Map<string, Text>();
  /** A base do disco de cada aba (D-048): devolvida sem mexer em `editor.salvar`. */
  const bases = new Map<string, VersaoDoDisco>();
  /** O texto que a aba tinha antes da última recarga do disco: voltar a ele (desfazer) é "desfez uma alteração externa". */
  const antesDaRecarga = new Map<string, Text>();
  const rolagens = new Map<string, unknown>();
  const linhasNoTopo = new Map<string, number>();
  /** Gravação em andamento por aba, e se outra foi pedida enquanto isso (com que modo). */
  const gravando = new Map<string, Promise<boolean>>();
  const gravarDeNovo = new Map<string, ModoDeSalvar>();
  const recarregando = new Set<string>();
  /** Quando cada aba ficou ativa pela última vez (um contador, não a hora): a ordem de "mais recente" de R-12.3. */
  const usos = new Map<string, number>();
  let usoAtual = 0;
  let vista: VistaDoEditor | null = null;
  let contador = 0;

  const avisar = (lista: Set<() => void>): void => {
    for (const ouvinte of [...lista]) ouvinte();
  };

  const trocarProjeto = (projetoId: string, novo: AbasDeUmProjeto | null): void => {
    const ativaId = novo?.ativaId ?? null;
    if (ativaId !== null && ativaId !== retrato.porProjeto.get(projetoId)?.ativaId) usos.set(ativaId, ++usoAtual);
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
    antesDaRecarga.delete(abaId);
    rolagens.delete(abaId);
    linhasNoTopo.delete(abaId);
    gravarDeNovo.delete(abaId);
    usos.delete(abaId);
  };

  const novaAba = (id: string, projeto: { id: string; pastaId: string }, relativo: string, chave: string, nome: string): AbaDoEditor => ({
    id,
    projetoId: projeto.id,
    pastaId: projeto.pastaId,
    relativo,
    chave,
    nome,
    tipo: 'nao-exibivel',
    naoExibivel: 'binario',
    somenteLeitura: null,
    codificacao: 'utf-8',
    bom: false,
    fimDeLinha: 'LF',
    misto: false,
    linguagem: linguagemDoArquivo(nome),
    indentacao: INDENTACAO_PADRAO,
    suja: false,
    salvando: false,
    falha: null,
    conflito: false,
    manteve: false,
    apagada: false,
    desfezExterna: false,
    recuperada: false,
    previa: false,
  });

  /** Cria o estado de uma aba de texto a partir do que o principal leu, e devolve o que muda no retrato dela. */
  const montarTexto = (abaId: string, nome: string, aberto: TextoAberto, arquivo: Arquivo): Partial<AbaDoEditor> => {
    const indentacao = detectarIndentacao(aberto.texto.split('\n', 2_001));
    const estado = fabrica({ texto: aberto.texto, nome, linguagem: linguagemDoArquivo(nome), indentacao, somenteLeitura: aberto.somenteLeitura !== null, arquivo });
    estados.set(abaId, estado);
    salvos.set(abaId, estado.doc);
    bases.set(abaId, aberto.versao);
    const { somenteLeitura, codificacao, bom, fimDeLinha, misto } = aberto;
    return { tipo: 'texto', naoExibivel: null, somenteLeitura, codificacao, bom, fimDeLinha, misto, indentacao };
  };

  /** O que uma aba volta a ser depois de recarregada ou gravada: sem nenhuma pendência com o disco. */
  const EM_DIA = { suja: false, salvando: false, falha: null, conflito: false, manteve: false, apagada: false, desfezExterna: false, recuperada: false } as const;

  /** Uma gravação: manda o texto de agora com a base de agora e aplica a resposta (planos/06-editor-contrato.md, "Editar e salvar"). */
  const gravar = async (abaId: string, modo: ModoDeSalvar): Promise<boolean> => {
    const aba = achar(abaId);
    const estado = estados.get(abaId);
    const base = bases.get(abaId);
    if (!aba || !estado || !base || aba.tipo !== 'texto' || aba.somenteLeitura !== null) return false;
    // O texto enviado: guardado para comparar na volta (CA-03.10: o que foi digitado durante a gravação continua não salvo).
    const enviado = estado.doc;
    trocarAba(abaId, { salvando: true });
    let resposta: Resultado<ArquivoSalvo>;
    try {
      resposta = await porta.salvar({
        projetoId: aba.projetoId,
        pastaId: aba.pastaId,
        relativo: aba.relativo,
        texto: enviado.toString(),
        base,
        ...(modo === 'conferir' ? {} : { modo }),
        ...(modo === 'recriar' ? { atributos: { bom: aba.bom, fimDeLinha: aba.fimDeLinha } } : {}),
      });
    } catch {
      resposta = { ok: false, erro: { codigo: 'INESPERADO', mensagem: '' } };
    }
    // A aba fechou durante a gravação: não há mais o que atualizar.
    if (!achar(abaId)) return false;
    if (resposta.ok) {
      const { versao, bom, fimDeLinha, misto } = resposta.valor;
      bases.set(abaId, versao);
      salvos.set(abaId, enviado);
      // Gravado por pedido da pessoa: o texto de antes da recarga deixa de ser "a alteração externa desfeita".
      antesDaRecarga.delete(abaId);
      const suja = !(estados.get(abaId)?.doc.eq(enviado) ?? true);
      trocarAba(abaId, { ...EM_DIA, suja, bom, fimDeLinha, misto });
      return !suja;
    }
    const codigo = resposta.erro.codigo;
    // O disco não é a base (CA-03.7): nada foi gravado; a faixa do conflito abre (ou reabre).
    if (codigo === 'CONFLITO_DISCO') trocarAba(abaId, { salvando: false, conflito: true, manteve: false, falha: null });
    // O arquivo sumiu e o aviso do principal ainda não chegou: a gravação comum nunca recria (D-057).
    else if (codigo === 'NAO_ENCONTRADO' && modo !== 'recriar') trocarAba(abaId, { salvando: false, apagada: true, falha: null });
    else trocarAba(abaId, { salvando: false, falha: codigo });
    return false;
  };

  const salvar = (abaId: string, modo: ModoDeSalvar = 'conferir'): Promise<boolean> => {
    const emAndamento = gravando.get(abaId);
    if (emAndamento) {
      // O pedido da pessoa (sobrescrever, recriar) não é rebaixado por um pedido comum que chegue depois.
      if (modo !== 'conferir' || !gravarDeNovo.has(abaId)) gravarDeNovo.set(abaId, modo);
      return emAndamento;
    }
    const promessa = (async () => {
      let limpa = await gravar(abaId, modo);
      // Pedida outra durante a gravação: grava o texto de agora, com a base que a anterior deixou.
      for (let proximo = gravarDeNovo.get(abaId); proximo !== undefined; proximo = gravarDeNovo.get(abaId)) {
        gravarDeNovo.delete(abaId);
        limpa = await gravar(abaId, proximo);
      }
      gravando.delete(abaId);
      return limpa;
    })();
    gravando.set(abaId, promessa);
    return promessa;
  };

  /**
   * Troca o texto da aba pelo do disco. `automatica`: a recarga da aba limpa (R-03.8); se a pessoa digitou enquanto o disco
   * era lido, nada é trocado e a aba entra em conflito (CA-08.4). As regras de R-03.5 valem de novo: a aba pode passar a
   * somente leitura ou a não exibível.
   */
  const recarregar = async (abaId: string, automatica: boolean): Promise<void> => {
    const aba = achar(abaId);
    if (!aba || abaSemArquivo(aba) || recarregando.has(abaId)) return;
    recarregando.add(abaId);
    let resposta: Resultado<ArquivoAberto>;
    try {
      resposta = await porta.recarregar({ projetoId: aba.projetoId, pastaId: aba.pastaId, relativo: aba.relativo });
    } catch {
      resposta = { ok: false, erro: { codigo: 'INESPERADO', mensagem: '' } };
    } finally {
      recarregando.delete(abaId);
    }
    const agora = achar(abaId);
    if (!agora) return;
    if (!resposta.ok) {
      if (resposta.erro.codigo === 'NAO_ENCONTRADO') trocarAba(abaId, { apagada: true });
      // Não deu para ler: a aba fica com o texto que tem e a faixa do conflito, de onde dá para tentar de novo.
      else if (agora.tipo === 'texto' && !agora.conflito) trocarAba(abaId, { conflito: true, manteve: false });
      return;
    }
    const aberto = resposta.valor;
    if (automatica && agora.tipo === 'texto' && (agora.suja || agora.conflito || agora.desfezExterna)) {
      trocarAba(abaId, { conflito: true, manteve: false, apagada: false });
      return;
    }
    if (aberto.tipo !== 'texto') {
      limpar(abaId);
      trocarAba(abaId, { ...EM_DIA, tipo: 'nao-exibivel', naoExibivel: aberto.tipo === 'grande-demais' ? 'grande-demais' : 'binario', somenteLeitura: null });
      return;
    }
    const estado = estados.get(abaId);
    const { somenteLeitura, codificacao, bom, fimDeLinha, misto, versao } = aberto;
    // Sem estado (a aba não exibia o arquivo) ou mudou entre editável e somente leitura: o estado é refeito, sem histórico.
    if (!estado || agora.tipo !== 'texto' || (agora.somenteLeitura !== null) !== (somenteLeitura !== null)) {
      antesDaRecarga.delete(abaId);
      rolagens.delete(abaId);
      const parcial = montarTexto(abaId, agora.nome, aberto, { projetoId: agora.projetoId, pastaId: agora.pastaId, relativo: agora.relativo });
      trocarAba(abaId, { ...EM_DIA, ...parcial });
      const novo = estados.get(abaId);
      if (vista?.abaId === abaId && novo) vista.trocarEstado(novo);
      avisar(ouvintesDoTexto);
      return;
    }
    const antigo = estado.doc;
    const novo = estado.toText(aberto.texto);
    bases.set(abaId, versao);
    salvos.set(abaId, novo);
    if (!antigo.eq(novo)) {
      antesDaRecarga.set(abaId, antigo);
      const transacao = montarRecarga(estado, aberto.texto);
      if (vista?.abaId === abaId) vista.recarregar(transacao);
      else {
        estados.set(abaId, estado.update(transacao).state);
        // A rolagem guardada apontava para o texto antigo; a primeira linha visível continua valendo.
        rolagens.delete(abaId);
        avisar(ouvintesDoTexto);
      }
    }
    trocarAba(abaId, { ...EM_DIA, somenteLeitura, codificacao, bom, fimDeLinha, misto });
  };

  return {
    obter: () => retrato,
    doProjeto: (projetoId) => retrato.porProjeto.get(projetoId) ?? VAZIO,
    recentes: (projetoId) =>
      (retrato.porProjeto.get(projetoId)?.abas ?? []).filter((aba) => !abaSemArquivo(aba)).sort((a, b) => (usos.get(b.id) ?? 0) - (usos.get(a.id) ?? 0)),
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

    assinarEdicao(ouvinte) {
      ouvintesDeEdicao.add(ouvinte);
      return () => {
        ouvintesDeEdicao.delete(ouvinte);
      };
    },

    async abrir(projeto, relativo, opcoes = {}) {
      const ativar = opcoes.ativar !== false;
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
        if (ativar && atual.ativaId !== existente.id) trocarProjeto(projeto.id, { ...atual, ativaId: existente.id });
        return { tipo: 'aba', abaId: existente.id };
      }
      const id = `aba-${++contador}`;
      const nome = nomeDoRelativo(aberto.relativo);
      let aba = novaAba(id, projeto, aberto.relativo, aberto.chave, nome);
      if (aberto.tipo === 'texto') aba = { ...aba, ...montarTexto(id, nome, aberto, { projetoId: projeto.id, pastaId: projeto.pastaId, relativo: aberto.relativo }) };
      trocarProjeto(projeto.id, { abas: [...atual.abas, aba], ativaId: ativar ? id : (atual.ativaId ?? id) });
      return { tipo: 'aba', abaId: id };
    },

    abrirBiblioteca(projetoId, relativo, texto) {
      const atual = retrato.porProjeto.get(projetoId) ?? VAZIO;
      const chave = `${PASTA_DAS_BIBLIOTECAS}\\${relativo.toLowerCase()}`;
      const existente = atual.abas.find((a) => a.chave === chave && abaDeBiblioteca(a));
      if (existente) {
        if (atual.ativaId !== existente.id) trocarProjeto(projetoId, { ...atual, ativaId: existente.id });
        return existente.id;
      }
      const id = `aba-${++contador}`;
      const nome = nomeDoRelativo(relativo);
      const projeto = { id: projetoId, pastaId: PASTA_DAS_BIBLIOTECAS };
      // A versão do disco não existe: a aba nunca grava nem recarrega (somente leitura e sem arquivo do projeto).
      const parcial = montarTexto(id, nome, { tipo: 'texto', relativo, chave, texto, codificacao: 'utf-8', bom: false, fimDeLinha: 'LF', misto: false, somenteLeitura: 'grande', versao: { tamanho: 0, modificadoEm: 0, hash: '' } }, { projetoId, pastaId: PASTA_DAS_BIBLIOTECAS, relativo });
      const aba: AbaDoEditor = { ...novaAba(id, projeto, relativo, chave, nome), ...parcial, somenteLeitura: 'biblioteca' };
      trocarProjeto(projetoId, { abas: [...atual.abas, aba], ativaId: id });
      return id;
    },

    abrirReferencias(projeto, nome) {
      const atual = retrato.porProjeto.get(projeto.id) ?? VAZIO;
      const existente = atual.abas.find((a) => a.tipo === 'referencias');
      if (existente) {
        // Uma por projeto: a busca nova troca o nome da que já existe.
        trocarProjeto(projeto.id, { ...atual, abas: atual.abas.map((a) => (a.id === existente.id ? { ...a, nome } : a)), ativaId: existente.id });
        return existente.id;
      }
      const id = `aba-${++contador}`;
      const aba: AbaDoEditor = { ...novaAba(id, projeto, '', CHAVE_DAS_REFERENCIAS, nome), tipo: 'referencias', naoExibivel: null, linguagem: 'texto' };
      trocarProjeto(projeto.id, { abas: [...atual.abas, aba], ativaId: id });
      return id;
    },

    editar(abaId, montar) {
      const estado = estados.get(abaId);
      if (!estado) return false;
      if (vista?.abaId === abaId) {
        vista.despachar(montar(estado));
        return true;
      }
      // Fora da tela: o mesmo caminho de uma transação do editor (suja, desfazer, salvamento automático).
      this.receberEstado(abaId, estado.update(montar(estado)).state);
      return true;
    },

    abrirConfiguracoes(projeto) {
      const atual = retrato.porProjeto.get(projeto.id) ?? VAZIO;
      const existente = atual.abas.find((a) => a.tipo === 'configuracoes');
      if (existente) {
        if (atual.ativaId !== existente.id) trocarProjeto(projeto.id, { ...atual, ativaId: existente.id });
        return existente.id;
      }
      const id = `aba-${++contador}`;
      const aba: AbaDoEditor = { ...novaAba(id, projeto, '', CHAVE_DAS_CONFIGURACOES, CONFIGURACOES), tipo: 'configuracoes', naoExibivel: null, linguagem: 'texto' };
      trocarProjeto(projeto.id, { abas: [...atual.abas, aba], ativaId: id });
      return id;
    },

    abrirProblemas(projeto) {
      const atual = retrato.porProjeto.get(projeto.id) ?? VAZIO;
      const existente = atual.abas.find((a) => a.tipo === 'problemas');
      if (existente) {
        if (atual.ativaId !== existente.id) trocarProjeto(projeto.id, { ...atual, ativaId: existente.id });
        return existente.id;
      }
      const id = `aba-${++contador}`;
      const aba: AbaDoEditor = { ...novaAba(id, projeto, '', CHAVE_DOS_PROBLEMAS, PROBLEMAS), tipo: 'problemas', naoExibivel: null, linguagem: 'texto' };
      trocarProjeto(projeto.id, { abas: [...atual.abas, aba], ativaId: id });
      return id;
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
      // A aba das configurações não tem arquivo. Das outras, só a de texto está na lista de abertos do principal; soltar o
      // que não está lá também não é erro.
      if (!abaSemArquivo(aba)) void porta.fechar({ projetoId: aba.projetoId, pastaId: aba.pastaId, relativo: aba.relativo }).catch(() => undefined);
    },

    estadoDe: (abaId) => estados.get(abaId),

    receberEstado(abaId, estado) {
      const anterior = estados.get(abaId);
      if (anterior === undefined || anterior === estado) return;
      estados.set(abaId, estado);
      if (anterior.doc !== estado.doc) {
        const aba = achar(abaId);
        // A aba recuperada continua não salva até Ctrl+S, mesmo que o texto volte a ser o do disco (R-13.2).
        const suja = aba?.recuperada === true || !estado.doc.eq(salvos.get(abaId) ?? estado.doc);
        const parcial: Partial<AbaDoEditor> = {};
        if (aba?.suja !== suja) parcial.suja = suja;
        // R-03.8: voltar ao texto de antes da recarga (Ctrl+Z) deixa a aba suja e sem salvamento automático até Ctrl+S;
        // refazer a recarga (o texto volta a ser o do disco) tira a marca.
        const antes = antesDaRecarga.get(abaId);
        if (suja && aba && !aba.desfezExterna && antes !== undefined && estado.doc.eq(antes)) parcial.desfezExterna = true;
        else if (!suja && aba?.desfezExterna) parcial.desfezExterna = false;
        if (Object.keys(parcial).length > 0) trocarAba(abaId, parcial);
        for (const ouvinte of [...ouvintesDeEdicao]) ouvinte(abaId);
      }
      avisar(ouvintesDoTexto);
    },

    ligarVista(nova) {
      vista = nova;
    },

    abaNaTela: () => vista?.abaId ?? null,

    transacionar(abaId, montar) {
      const estado = estados.get(abaId);
      if (!estado) return;
      // Na tela, pelo editor: o estado volta ao armazém por `receberEstado`, como toda transação.
      if (vista?.abaId === abaId) return vista.despachar(montar(estado));
      estados.set(abaId, estado.update(montar(estado)).state);
      avisar(ouvintesDoTexto);
    },

    guardarRolagem(abaId, rolagem, linhaNoTopo) {
      if (!estados.has(abaId)) return;
      rolagens.set(abaId, rolagem);
      if (linhaNoTopo !== undefined) linhasNoTopo.set(abaId, linhaNoTopo);
    },
    rolagemDe: (abaId) => rolagens.get(abaId),
    linhaNoTopoDe: (abaId) => linhasNoTopo.get(abaId),

    salvar,

    mudouNoDisco({ projetoId, chave, estado }) {
      const aba = retrato.porProjeto.get(projetoId)?.abas.find((a) => a.chave === chave && !abaSemArquivo(a));
      if (!aba) return;
      if (estado === 'apagado') {
        if (!aba.apagada) trocarAba(aba.id, { apagada: true });
        return;
      }
      if (estado === 'presente') {
        // Voltou com o conteúdo que a aba já conhecia: volta ao normal, sem mais nada (R-03.9).
        if (aba.apagada) trocarAba(aba.id, { apagada: false });
        return;
      }
      // Alterado por fora (ou reapareceu diferente). Aba com texto da pessoa que não está no disco entra em conflito e nada é
      // gravado nem trocado; nova alteração reabre a faixa de quem tinha escolhido manter (D-056). Aba limpa recarrega.
      if (aba.tipo === 'texto' && (aba.suja || aba.conflito || aba.desfezExterna)) trocarAba(aba.id, { apagada: false, conflito: true, manteve: false });
      else void recarregar(aba.id, true);
    },

    baseDe: (abaId) => bases.get(abaId),

    async esperarGravacoes() {
      await Promise.all([...gravando.values()].map((gravacao) => gravacao.catch(() => false)));
    },

    async recuperar(projeto, copia) {
      const aberta = await this.abrir(projeto, copia.relativo);
      if (aberta.tipo === 'aba') {
        const aba = achar(aberta.abaId);
        const estado = estados.get(aberta.abaId);
        const base = bases.get(aberta.abaId);
        if (aba && estado && base && aba.tipo === 'texto' && aba.somenteLeitura === null) {
          const novo = estado.toText(copia.texto);
          // Igual ao que está no disco: não há o que recuperar, a aba fica limpa.
          if (estado.doc.eq(novo) && !aba.suja) return aba.id;
          // Troca o texto inteiro num passo do histórico: desfazer volta ao texto do disco, e a aba continua não salva.
          const recuperado = estado.update({ changes: { from: 0, to: estado.doc.length, insert: novo }, userEvent: 'input.recuperar' }).state;
          estados.set(aba.id, recuperado);
          rolagens.delete(aba.id);
          if (vista?.abaId === aba.id) vista.trocarEstado(recuperado);
          // CA-13.4: o disco mudou depois da cópia (o hash da base dela não é o do disco de agora).
          trocarAba(aba.id, { suja: true, recuperada: true, conflito: aba.conflito || base.hash !== copia.base.hash, manteve: false });
          avisar(ouvintesDoTexto);
          return aba.id;
        }
        // A aba que abriu não serve para o texto (binário, somente leitura): sai, e a recuperada entra no lugar.
        if (aba) this.fechar(aba.id);
      }
      // O arquivo não abre mais como texto editável: a aba nasce só da cópia. Sumiu do disco (ou o projeto está indisponível,
      // R-01.12): apagada no disco, e Ctrl+S pergunta se recria. Qualquer outro caso: em conflito, e Ctrl+S pergunta se sobrescreve.
      const sumiu = aberta.tipo === 'falha' && aberta.codigo === 'NAO_ENCONTRADO';
      const atual = retrato.porProjeto.get(projeto.id) ?? VAZIO;
      const id = `aba-${++contador}`;
      const nome = nomeDoRelativo(copia.relativo);
      const indentacao = detectarIndentacao(copia.texto.split('\n', 2_001));
      const estado = fabrica({ texto: copia.texto, nome, linguagem: linguagemDoArquivo(nome), indentacao, somenteLeitura: false, arquivo: { projetoId: projeto.id, pastaId: projeto.pastaId, relativo: copia.relativo } });
      estados.set(id, estado);
      // O texto do disco não é conhecido: a aba conta como não salva pelo `recuperada`, não pela comparação.
      salvos.set(id, estado.toText(''));
      bases.set(id, copia.base);
      const aba: AbaDoEditor = { ...novaAba(id, projeto, copia.relativo, copia.chave, nome), tipo: 'texto', naoExibivel: null, indentacao, suja: true, recuperada: true, apagada: sumiu, conflito: !sumiu };
      trocarProjeto(projeto.id, { abas: [...atual.abas, aba], ativaId: id });
      return id;
    },

    recarregar: (abaId) => recarregar(abaId, false),

    manterMinhaVersao(abaId) {
      const aba = achar(abaId);
      if (aba?.conflito && !aba.manteve) trocarAba(abaId, { manteve: true });
    },

    alternarPrevia(abaId) {
      const aba = achar(abaId);
      if (!podeVisualizar(aba)) return false;
      trocarAba(abaId, { previa: !aba.previa });
      return !aba.previa;
    },

    esquecer(projetoId) {
      const atual = retrato.porProjeto.get(projetoId);
      if (!atual) return;
      for (const aba of atual.abas) limpar(aba.id);
      trocarProjeto(projetoId, null);
    },
  };
}
