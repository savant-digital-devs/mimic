// Serviço de projetos (F-01, F-07), no processo principal: dono da lista de projetos, do projeto ativo e do estado de cada um.
// Nunca toca a pasta de um projeto: a existência é conferida pela sonda (D-106), com prazo (D-105), e o caminho real só sai por
// `raizDe` de projeto aberto e disponível. A interface nunca manda caminho para abrir (D-050): `abrirCaminho` e `localizar`
// recebem o que o seletor do principal devolveu. Nada aqui registra caminho no log.
import { win32 } from 'node:path';
import { z } from 'zod';
import { branchAceita, identificadorValido, LARGURA_MAXIMA_DO_PAINEL, LARGURA_MINIMA_DO_PAINEL, MODELO_PADRAO, MODELOS_DE_TASK, type ModeloDeTask } from '../../compartilhado/contexto/contrato';
import { falha, motivoDe, ok, type CodigoComMotivo, type CodigoErro, type Resultado } from '../../compartilhado/erros';
import { CORES_DE_PROJETO, type CorDeProjeto } from '../../compartilhado/projetos/cores';
import type { InterfaceDoProjeto } from '../../compartilhado/projetos/interface-do-projeto';
import { DIVISORIA_MAXIMA, DIVISORIA_MINIMA, INTERFACE_PADRAO, LARGURA_MAXIMA_DA_ARVORE, LARGURA_MINIMA_DA_ARVORE, TEMAS_DO_PROJETO } from '../../compartilhado/projetos/interface-do-projeto';
import { nomeSeguro, proximaCor, validarNome } from '../../compartilhado/projetos/regras';
import type { Aviso, EstadoDoProjeto, ProjetoNaBarra, VisaoDosProjetos, WorkspaceNaBarra } from '../../compartilhado/projetos/visao';
import { ehWorkspaceGeral, ICONE_PADRAO_DO_WORKSPACE, ICONES_DE_WORKSPACE, ID_DO_WORKSPACE_GERAL, NOME_DO_WORKSPACE_GERAL } from '../../compartilhado/workspaces';
import {
  AVISO_DA_MIGRACAO_PARA_WORKSPACES,
  MOTIVO_PASTA_DE_DADOS,
  MOTIVO_RAIZ_DE_DISCO,
  PASTA_EM_REDE,
  motivoContemOProjeto,
  motivoDentroDoProjeto,
  motivoJaEhAPastaDoProjeto,
  recusaDePasta,
  semLeitura,
} from '../../compartilhado/textos';
import { chaveDeCaminhoReal, ehRaizDeDisco, normalizarParaExibicao } from '../arquivos/canonico';
import type { ResultadoDaVerificacao } from '../arquivos/verificar-pasta';
import { atribuirCores, comparavel, idDoGeral, relacaoEntrePastas, sanearProjetos, temaValido, type ReferenciaDePasta } from '../dados/carga-de-projetos';
import type { Armazem } from '../dados/armazem';
import { LIMITE_DE_VINCULOS, type ProjetoGravado, type Projetos, type TaskDoProjeto, type WorkspaceGravado } from '../dados/esquemas';
import { registrar, registrarErro } from '../log/log';
import type { Supervisor } from '../terminais/supervisor';
import { classificarPasta, contemRepositorio, type ClassificacaoDePasta, type PastaVerificada } from '../workspaces/classificar-pasta';
import type { SituacaoDaPasta } from '../workspaces/resultados-de-procura';
import type { Sonda } from './sonda';
import type { TipoDeUnidade } from './tipo-de-unidade';

/**
 * O que `criarWorkspace` usa da procura (tarefa 7): o resultado guardado no principal pelo id que a interface recebeu. `raiz` é
 * a pasta escolhida em "Abrir pasta…" (vira a `pastaRaiz` do workspace) e `pastas` são as candidatas, na ordem dos índices
 * que a interface mostrou. Uso único: `tomar` de um id desconhecido ou já usado devolve `null`.
 */
export interface ResultadosParaCriar {
  tomar(resultadoId: string): { raiz: string; pastas: readonly string[] } | null;
}

export interface DependenciasDoServico {
  /** Só `alterar` é usado: a gravação (com atraso e repetição) é do armazém. */
  armazem: Pick<Armazem<Projetos>, 'alterar'>;
  /** O valor lido de `projetos.json` (já saneado na leitura; o serviço saneia de novo, sem efeito). */
  inicial: Projetos;
  /** Caminhos descartados na leitura (D-115). */
  descartados: string[];
  /** Leitura `versao-mais-nova` ou `ilegivel` (CA-G.9): tudo vale em memória e nada vai para o armazém. */
  somenteMemoria: boolean;
  sonda: Pick<Sonda, 'verificar'>;
  tipoDeUnidade(chave: string): Promise<TipoDeUnidade>;
  /** Chave canônica da pasta de dados do Mimic (recusa de R-01.4). */
  chaveDaPastaDeDados: string;
  terminais: Pick<Supervisor, 'listar' | 'encerrar'>;
  avisar(aviso: Omit<Aviso, 'id'>): void;
  novoId(): string;
  /** R-17.19: o perfil cujo `ghuser` casa com todas as contas da D-281, ou `null`. Chamado só na partida com o aviso pendente. */
  perfilPreSelecionadoDaMigracao?(): string | null;
  /** Os resultados da procura (tarefa 7). Sem eles, `criarWorkspace` com itens responde `NAO_ENCONTRADO`. */
  resultados?: ResultadosParaCriar;
  /** Busca rasa de R-17.7 (padrão: a do `fs`, em `workspaces/classificar-pasta.ts`). */
  contemRepositorio?(real: string): Promise<boolean>;
}

/** Estado de um projeto aberto que não é gravado. */
interface Vivo {
  estado: EstadoDoProjeto;
  codigo: CodigoComMotivo | null;
  /** Chave canônica da última verificação disponível desta geração; `null` fora de `disponivel`. */
  chave: string | null;
  /** Cresce a cada verificação ou marcação; resultado de geração antiga é descartado (I-9). */
  /** Caminho real com a caixa gravada em disco (para `raizDe`); `null` fora de `disponivel`. */
  real: string | null;
  geracao: number;
  /** Verificação em andamento (cada uma limitada a 2 s pela sonda). */
  pendente: Promise<void> | null;
}

/** Parcial aceito em `guardarInterface`: campo fora do esquema recusa a gravação inteira (o esquema do disco é tolerante). */
const ParcialDaInterface = z.strictObject({
  visao: z.enum(['editor', 'terminal', 'dividir']).optional(),
  arvore: z.strictObject({ editor: z.boolean().optional(), terminal: z.boolean().optional(), dividir: z.boolean().optional() }).optional(),
  divisoria: z.number().min(DIVISORIA_MINIMA).max(DIVISORIA_MAXIMA).nullable().optional(),
  larguraDaArvore: z.number().int().min(LARGURA_MINIMA_DA_ARVORE).max(LARGURA_MAXIMA_DA_ARVORE).nullable().optional(),
  painelAberto: z.boolean().optional(),
  larguraDoPainel: z.number().int().min(LARGURA_MINIMA_DO_PAINEL).max(LARGURA_MAXIMA_DO_PAINEL).nullable().optional(),
  tema: z.enum(TEMAS_DO_PROJETO).optional(),
});
export type ParcialDaInterface = z.input<typeof ParcialDaInterface>;

/** R-17.10: o que as configurações do workspace mudam na hora (o perfil vale só depois da confirmação, tarefa própria). */
const ParcialDoWorkspace = z.strictObject({
  nome: z.string().optional(),
  icone: z.enum(ICONES_DE_WORKSPACE).optional(),
  cor: z.enum(CORES_DE_PROJETO).optional(),
  tema: z.enum(TEMAS_DO_PROJETO).optional(),
});
export type ParcialDoWorkspace = z.input<typeof ParcialDoWorkspace>;

/** O nome de um perfil (R-17.14: até 200 caracteres, sem caractere de controle), ou `null` em "Nenhum". */
// eslint-disable-next-line no-control-regex -- é justamente o caractere de controle que o nome não pode ter
const NomeDePerfil = z.string().min(1).max(200).regex(/^[^\u0000-\u001f\u007f]*$/u).nullable();

/** "Novo workspace" (R-17.9): o nome passa por `validarNome`; ícone, cor e tema ausentes valem o padrão. */
const DadosDoWorkspaceNovo = z.strictObject({
  nome: z.string(),
  icone: z.enum(ICONES_DE_WORKSPACE).optional(),
  cor: z.enum(CORES_DE_PROJETO).optional(),
  tema: z.enum(TEMAS_DO_PROJETO).optional(),
  perfil: NomeDePerfil.optional(),
});
export type DadosDoWorkspaceNovo = z.input<typeof DadosDoWorkspaceNovo>;
/** As pastas marcadas no diálogo: o resultado da procura guardado no principal e os índices (nunca caminhos, D-050). */
export type ItensDoWorkspaceNovo =
  | {
      resultadoId: string;
      indices: number[];
    }
  /**
   * A pasta escolhida em "Abrir pasta…" que vira projeto (R-17.7): o canal a tira da escolha guardada no principal. O workspace
   * e o projeto nascem na mesma gravação (R-17.20), com a pasta como raiz; se ela não entra, nada é gravado.
   */
  | { pasta: string };

const comMotivo = (codigo: CodigoErro): CodigoComMotivo => (codigo === 'CONFLITO_DISCO' ? 'INESPERADO' : codigo);

export class ServicoDeProjetos {
  private dados: Projetos;
  private descartadosAtuais: string[];
  private readonly vivos = new Map<string, Vivo>();
  private readonly ouvintes = new Set<(visao: VisaoDosProjetos) => void>();
  /** Fila única de `abrirCaminho` e `localizar`. */
  private fila: Promise<unknown> = Promise.resolve();
  /** R-01.7: o ativo da partida ainda pode ser trocado pelo primeiro disponível? */
  private escolhaDaPartidaPendente = false;
  private usuarioTrocou = false;
  private geracoes = 0;

  constructor(private readonly deps: DependenciasDoServico) {
    this.dados = deps.inicial;
    this.descartadosAtuais = [...deps.descartados];
  }

  // ——— Leitura ———

  visao(): VisaoDosProjetos {
    // D-137: enquanto a escolha da partida (R-01.7) ainda pode trocar o ativo gravado, ele não sai como indisponível: a tela
    // não desenha a área do indisponível nem marca `pronto` num ativo que vai ser trocado. Sai como "verificando".
    // Só enquanto há outro aberto que ainda pode ser escolhido (verificando ou disponível): sem ele, o gravado continua o ativo.
    const segurado = this.seguradoNaPartida();
    const { workspaces, workspaceDe } = this.workspacesDaVisao();
    const projetos = this.abertos().map((p): ProjetoNaBarra => {
      const pasta = p.pastas[0];
      const real = this.vivos.get(p.id);
      const vivo = p.id === segurado && real?.estado === 'indisponivel' ? { ...real, estado: 'verificando' as const } : real;
      return {
        id: p.id,
        pastaId: pasta?.id ?? '',
        nome: p.nomeExibicao,
        cor: p.cor ?? proximaCor([]),
        caminho: pasta?.caminho ?? '',
        estado: vivo?.estado ?? 'verificando',
        motivo: vivo?.estado === 'indisponivel' && vivo.codigo !== null ? motivoDe(vivo.codigo) : null,
        // Só os campos conhecidos: o que o esquema tolerante do disco preservou a mais não atravessa o canal (estrito).
        interface: {
          visao: p.interface.visao,
          arvore: { editor: p.interface.arvore.editor, terminal: p.interface.arvore.terminal, dividir: p.interface.arvore.dividir },
          divisoria: p.interface.divisoria,
          larguraDaArvore: p.interface.larguraDaArvore,
          painelAberto: p.interface.painelAberto,
          larguraDoPainel: p.interface.larguraDoPainel,
          ...(p.interface.tema && p.interface.tema !== 'padrao' ? { tema: p.interface.tema } : {}),
        },
        // Só quando há o que dizer: ausente vale "não confiável" e "faixa não dispensada" (R-15.8).
        ...this.camposDaConfianca(p),
        workspaceId: workspaceDe(p),
      };
    });
    const ativoId = this.dados.projetoAtivoId;
    for (const projeto of projetos) {
      const workspace = workspaces.find((w) => w.id === projeto.workspaceId)!;
      workspace.projetoIds.push(projeto.id);
      // R-17.17: só os projetos que não são o ativo acendem o indicador do workspace.
      if (projeto.id === ativoId) continue;
      if (projeto.estado === 'indisponivel') workspace.indicadores.indisponivel += 1;
      if (projeto.estado === 'verificando') workspace.indicadores.verificando += 1;
    }
    const doAtivo = projetos.find((p) => p.id === ativoId)?.workspaceId;
    const workspaceAtivoId = [this.dados.workspaceAtivoId, doAtivo].find((id) => workspaces.some((w) => w.id === id)) ?? workspaces[0]?.id ?? null;
    return { projetos, ativoId, workspaces, workspaceAtivoId };
  }

  /**
   * F-17: os workspaces abertos para a visão e o workspace de cada projeto aberto. Projeto aberto sem workspace aberto (o que
   * ainda não passou pela carga, ou foi aberto antes de haver workspace) vai para o primeiro aberto, como na carga (R-17.20);
   * sem nenhum aberto, para um "Geral" sintético, só na visão (a próxima carga o grava).
   */
  private workspacesDaVisao(): { workspaces: WorkspaceNaBarra[]; workspaceDe(projeto: ProjetoGravado): string } {
    const abertos = atribuirCores(this.dados.workspaces.filter((w) => w.aberto));
    const workspaces = abertos.map(
      (w): WorkspaceNaBarra => ({
        id: w.id,
        nome: w.nome,
        icone: w.icone,
        cor: w.cor ?? proximaCor([]),
        tema: w.tema,
        perfil: w.perfil,
        pastaRaiz: w.pastaRaiz,
        projetoIds: [],
        indicadores: { execucao: 0, indisponivel: 0, verificando: 0, alerta: 0 },
      }),
    );
    const conhecido = (id: string | null) => id !== null && workspaces.some((w) => w.id === id);
    if (workspaces.length === 0 && this.abertos().some((p) => !conhecido(p.workspaceId))) {
      const ativo = this.aberto(this.dados.projetoAtivoId ?? '');
      workspaces.push({
        id: idDoGeral(new Set(this.dados.workspaces.map((w) => w.id))),
        nome: NOME_DO_WORKSPACE_GERAL,
        icone: ICONE_PADRAO_DO_WORKSPACE,
        cor: proximaCor([]),
        tema: temaValido(ativo?.interface.tema),
        perfil: null,
        pastaRaiz: null,
        projetoIds: [],
        indicadores: { execucao: 0, indisponivel: 0, verificando: 0, alerta: 0 },
      });
    }
    return { workspaces, workspaceDe: (p) => (conhecido(p.workspaceId) ? p.workspaceId! : workspaces[0]!.id) };
  }

  /** D-137: id do ativo gravado que a escolha da partida ainda pode trocar (publicado como "verificando" se indisponível). */
  private seguradoNaPartida(): string | null {
    const ativo = this.dados.projetoAtivoId;
    const podeTrocar = this.abertosDoWorkspaceAtivo().some((p) => p.id !== ativo && this.vivos.get(p.id)?.estado !== 'indisponivel');
    return this.escolhaDaPartidaPendente && !this.usuarioTrocou && podeTrocar ? ativo : null;
  }

  aoMudar(fn: (visao: VisaoDosProjetos) => void): () => void {
    this.ouvintes.add(fn);
    return () => this.ouvintes.delete(fn);
  }

  /** Caminhos descartados na leitura e na partida (só caminhos como `projetos[2].aberto`, nunca valores). */
  descartados(): string[] {
    return [...this.descartadosAtuais];
  }

  /** Caminho real da pasta, com a caixa gravada em disco (da sonda), só de projeto aberto e disponível. */
  raizDe(projetoId: string, pastaId: string): string | null {
    const projeto = this.aberto(projetoId);
    const vivo = this.vivos.get(projetoId);
    if (!projeto || !vivo || vivo.estado !== 'disponivel') return null;
    if (!projeto.pastas.some((p) => p.id === pastaId)) return null;
    return vivo.real;
  }

  // ——— Partida (R-01.7, R-01.10) ———

  async iniciar(): Promise<void> {
    const saneado = sanearProjetos(this.dados, this.descartadosAtuais);
    let mudou = saneado.mudou;
    this.descartadosAtuais = saneado.descartados;
    // Projeto gravado na pasta de dados do Mimic (pela última chave ou pelo caminho): fecha, sem verificar.
    const projetos = saneado.projetos.projetos.map((p, indice) => {
      if (!p.aberto || !p.pastas.some((pasta) => this.naPastaDeDados(this.referenciaGravada(pasta)))) return p;
      this.acusar(`projetos[${indice}].aberto`);
      mudou = true;
      return { ...p, aberto: false };
    });
    let projetoAtivoId = saneado.projetos.projetoAtivoId;
    let workspaces = saneado.projetos.workspaces;
    const abertos = projetos.filter((p) => p.aberto);
    // CA-17.18, R-17.5: com workspace ativo aberto, o ativo sai só dele (o último ativo dele, senão o primeiro, senão nenhum:
    // o workspace vazio continua ativo e vazio); o "último projeto ativo" do workspace acompanha o ativo (R-17.20).
    const workspaceAtivo = workspaces.find((w) => w.aberto && w.id === saneado.projetos.workspaceAtivoId) ?? null;
    const candidatos = workspaceAtivo ? abertos.filter((p) => p.workspaceId === workspaceAtivo.id) : abertos;
    if (!candidatos.some((p) => p.id === projetoAtivoId)) {
      const escolhido = (workspaceAtivo && candidatos.find((p) => p.id === workspaceAtivo.ultimoProjetoAtivoId)) || candidatos[0];
      const primeiro = escolhido?.id ?? null;
      if (primeiro !== projetoAtivoId) mudou = true;
      projetoAtivoId = primeiro;
      if (workspaceAtivo && primeiro !== null && workspaceAtivo.ultimoProjetoAtivoId !== primeiro) {
        workspaces = workspaces.map((w) => (w.id === workspaceAtivo.id ? { ...w, ultimoProjetoAtivoId: primeiro } : w));
        mudou = true;
      }
    }
    let valor: Projetos = { ...saneado.projetos, projetoAtivoId, projetos, workspaces };
    // R-17.19: a primeira partida depois da migração pré-escolhe o perfil de "Geral" e publica o aviso único; o aviso pendente
    // sai na mesma gravação, e a próxima partida não avisa de novo.
    const avisarMigracao = valor.avisoDeWorkspacesPendente;
    if (avisarMigracao) {
      const perfil = this.perfilDaMigracao();
      valor = {
        ...valor,
        avisoDeWorkspacesPendente: false,
        workspaces: valor.workspaces.map((w) => (w.id === ID_DO_WORKSPACE_GERAL && w.perfil === null && perfil !== null ? { ...w, perfil } : w)),
      };
      mudou = true;
    }
    // Gravação que falha na partida: o saneado e a migração valem em memória, como em somente memória; o aviso sai uma vez
    // nesta execução (a próxima partida, com o aviso ainda pendente no disco, tenta de novo).
    if (!mudou || !this.gravar(valor, false)) this.dados = valor;
    if (avisarMigracao) this.deps.avisar({ nivel: 'aviso', texto: AVISO_DA_MIGRACAO_PARA_WORKSPACES });

    this.escolhaDaPartidaPendente = true;
    this.usuarioTrocou = false;
    for (const p of abertos) this.vivos.set(p.id, { estado: 'verificando', codigo: null, chave: null, real: null, geracao: this.novaGeracao(), pendente: null });
    const verificacoes = abertos.map((p) => this.verificar(p.id, false));
    this.emitir();
    await Promise.all(verificacoes);
    const pendente = this.escolhaDaPartidaPendente;
    this.decidirAtivoDaPartida();
    // A escolha terminou aqui (sem outra emissão depois): o ativo segurado como verificando aparece no estado real (D-137).
    if (pendente && !this.escolhaDaPartidaPendente) this.emitir();
  }

  // ——— Abrir e localizar (fila única) ———

  abrirCaminho(caminho: string): Promise<Resultado<{ projetoId: string } | null>> {
    if (typeof caminho !== 'string' || caminho === '') return Promise.resolve(falha('ENTRADA_INVALIDA'));
    return this.naFila(() => this.abrirAgora(caminho, null));
  }

  /**
   * "Adicionar a" (R-17.7, primeiro caso): abre a pasta escolhida como projeto no workspace pedido (`null`: o ativo, ou "Geral"
   * sem workspace). Mesmas recusas e mesma regra de pasta já aberta de `abrirCaminho` (R-01.3: ativa o existente, onde estiver).
   */
  adicionarProjeto(caminho: string, workspaceId: string | null): Promise<Resultado<{ projetoId: string } | null>> {
    if (typeof caminho !== 'string' || caminho === '') return Promise.resolve(falha('ENTRADA_INVALIDA'));
    if (workspaceId !== null && (typeof workspaceId !== 'string' || workspaceId === '')) return Promise.resolve(falha('ENTRADA_INVALIDA'));
    return this.naFila(async () => {
      if (workspaceId !== null && !this.comGeral().workspaces.some((w) => w.id === workspaceId && w.aberto)) return falha('NAO_ENCONTRADO');
      return this.abrirAgora(caminho, workspaceId);
    });
  }

  /** R-17.7: o que fazer com a pasta escolhida em "Abrir pasta…". Recusa e pasta ilegível já saem com o aviso de F-01. */
  async classificar(caminho: string): Promise<ClassificacaoDePasta> {
    const classificacao = await classificarPasta(caminho, {
      verificar: async (c) => (await Promise.all([this.verificarPelaSonda(c), this.esperarVerificacoes()]))[0],
      recusa: (r, contemRecusa) => this.recusaDaClassificacao(r, contemRecusa),
      raizAberta: (r) => this.raizAberta(r),
      igualAUmAberto: (r) => this.abertos().some((p) => this.relacaoCom(this.referenciaVerificada(r), p) === 'igual'),
      contemRepositorio: (real) => (this.deps.contemRepositorio ?? contemRepositorio)(real),
    });
    if (classificacao.tipo === 'recusa') this.deps.avisar({ nivel: 'erro', texto: recusaDePasta(classificacao.exibicao, classificacao.motivo) });
    if (classificacao.tipo === 'ilegivel') this.avisarLeitura(normalizarParaExibicao(classificacao.exibicao), classificacao.codigo);
    return classificacao;
  }

  /** R-01.4 na classificação: a mesma pasta de um aberto não é recusa (ativa o existente); "contém" só conta com `contemRecusa`. */
  private recusaDaClassificacao(r: PastaVerificada, contemRecusa: boolean): string | null {
    if (ehRaizDeDisco(r.chave)) return MOTIVO_RAIZ_DE_DISCO;
    const nova = this.referenciaVerificada(r);
    if (this.naPastaDeDados(nova)) return MOTIVO_PASTA_DE_DADOS;
    const dentro = this.abertos().find((p) => this.relacaoCom(nova, p) === 'dentro');
    if (dentro) return motivoDentroDoProjeto(dentro.nomeExibicao);
    const contem = contemRecusa ? this.abertos().find((p) => this.relacaoCom(nova, p) === 'contem') : undefined;
    if (contem) return motivoContemOProjeto(contem.nomeExibicao);
    return null;
  }

  /**
   * O workspace aberto cuja pasta-raiz é esta (pelo caminho gravado, sem caixa). A raiz que é a própria pasta de um projeto
   * (aberto, ou fechado e lembrado; o "Novo workspace" de pasta única grava a pasta como raiz) não conta: ela é a pasta do
   * projeto, que R-01.3 ativa e R-01.8 devolve com nome e cor.
   */
  private raizAberta(r: PastaVerificada): string | null {
    const nova = this.referenciaVerificada(r);
    if (this.dados.projetos.some((p) => this.relacaoCom(nova, p) === 'igual')) return null;
    const casa = (raiz: string) => [nova.caminho, nova.chave].includes(comparavel(raiz));
    return this.dados.workspaces.find((w) => w.aberto && w.pastaRaiz !== null && casa(w.pastaRaiz))?.id ?? null;
  }

  /**
   * R-17.8 e R-17.9: a situação de cada pasta achada pela procura (caminho real) diante dos projetos abertos: a mesma pasta de
   * um aberto dá o workspace dele ("Mover de Geral" ou "Já está no workspace"); a pasta de dados, dentro de um aberto ou que
   * contém um aberto é a recusa de R-01.4 (sai da lista e é contada). "Criar" confere tudo de novo pela sonda.
   */
  situacaoDasPastas(reais: readonly string[]): SituacaoDaPasta[] {
    const base = this.comGeral();
    const abertos = base.projetos.filter((p) => p.aberto);
    return reais.map((real): SituacaoDaPasta => {
      const nova: ReferenciaDePasta = { caminho: comparavel(real), chave: comparavel(chaveDeCaminhoReal(real)) };
      if (this.naPastaDeDados(nova)) return { tipo: 'recusa' };
      const igual = abertos.find((p) => this.relacaoCom(nova, p) === 'igual');
      if (igual) return { tipo: 'aberta', workspaceId: this.workspaceDe(base, igual) ?? ID_DO_WORKSPACE_GERAL };
      if (abertos.some((p) => this.relacaoCom(nova, p) !== null)) return { tipo: 'recusa' };
      return { tipo: 'livre' };
    });
  }

  localizar(id: string, caminho: string): Promise<Resultado<void>> {
    if (!this.aberto(id)) return Promise.resolve(falha('NAO_ENCONTRADO'));
    if (typeof caminho !== 'string' || caminho === '') return Promise.resolve(falha('ENTRADA_INVALIDA'));
    return this.naFila(() => this.localizarAgora(id, caminho));
  }

  private async abrirAgora(caminho: string, destino: string | null): Promise<Resultado<{ projetoId: string } | null>> {
    const exibicaoPedida = normalizarParaExibicao(caminho);
    // Em paralelo com a sonda: aquece o cache da letra (D-110). O tipo que vale é o da chave, pedido depois.
    void this.deps.tipoDeUnidade(exibicaoPedida).catch(() => undefined);
    // A sonda do caminho novo corre junto com a espera das verificações em andamento; a decisão vem depois das duas.
    const [r] = await Promise.all([this.verificarPelaSonda(caminho), this.esperarVerificacoes()]);
    if (r.estado === 'indisponivel') {
      this.avisarLeitura(exibicaoPedida, r.codigo);
      return ok(null);
    }
    const nova = this.referenciaVerificada(r);

    // Se um disponível e um indisponível casam com a pasta, vale o disponível (é a pasta dele agora).
    const iguais = this.abertos().filter((p) => this.relacaoCom(nova, p) === 'igual');
    const existente = iguais.find((p) => this.vivos.get(p.id)?.estado !== 'indisponivel') ?? iguais[0];
    if (existente && this.vivos.get(existente.id)?.estado === 'indisponivel') {
      // D-138 (3): a pasta de um aberto indisponível (reconhecida pela última chave) é um "Localizar" automático: passa pelas
      // mesmas recusas, grava o caminho novo, volta disponível com nome e cor e vira o ativo.
      const recusa = this.motivoDeRecusa(r.chave, nova, existente.id);
      if (recusa !== null) {
        this.deps.avisar({ nivel: 'erro', texto: recusaDePasta(r.exibicao, recusa) });
        return ok(null);
      }
      if (!this.reencontrar(existente.id, r) || !this.ativarInterno(existente.id)) return falha('INESPERADO');
      void this.avisarUnidade(r.chave);
      return ok({ projetoId: existente.id });
    }
    if (existente) {
      if (!this.ativarInterno(existente.id)) return falha('INESPERADO');
      return ok({ projetoId: existente.id });
    }
    const motivo = this.motivoDeRecusa(r.chave, nova);
    if (motivo !== null) {
      this.deps.avisar({ nivel: 'erro', texto: recusaDePasta(r.exibicao, motivo) });
      return ok(null);
    }

    // Com destino, o "Geral" que só existe na visão é gravado junto (o destino pode ser ele).
    const base = destino === null ? this.dados : this.comGeral();
    const noAtivo = destino ?? this.workspaceAtivoAberto();
    const coresAbertas = this.abertos().flatMap((p) => (p.cor === null ? [] : [p.cor]));
    const fechado = this.dados.projetos.find((p) => !p.aberto && p.pastas.some((pasta) => relacaoEntrePastas(nova, this.referenciaGravada(pasta)) === 'igual'));
    let projeto: ProjetoGravado;
    if (fechado) {
      // Reabre com nome e cor guardados (D-064), no fim da barra. O caminho escolhido agora passa a valer: o gravado pode ser
      // de uma unidade remapeada ou de um `subst` que não existe mais, e a próxima partida o verificaria.
      const [primeira, ...demais] = fechado.pastas;
      projeto = {
        ...fechado,
        aberto: true,
        cor: fechado.cor ?? proximaCor(coresAbertas),
        // Plano 18a, tarefa 14: sem destino nem workspace ativo, o registro guardado não volta para um workspace fechado (a
        // carga o reabriria e a visão não): vai para "Geral", como um projeto novo. Workspace fechado não reabre (D-313).
        workspaceId: noAtivo ?? (this.dados.workspaces.some((w) => w.id === fechado.workspaceId && w.aberto) ? fechado.workspaceId : null),
        pastas: primeira ? [{ ...primeira, caminho: this.caminhoGravavel(r), ultimaChave: r.chave }, ...demais] : [{ id: this.deps.novoId(), caminho: this.caminhoGravavel(r), ultimaChave: r.chave }],
      };
    } else {
      projeto = {
        id: this.deps.novoId(),
        nomeExibicao: nomeSeguro(win32.basename(r.exibicao), r.real),
        cor: proximaCor(coresAbertas),
        aberto: true,
        interface: { ...INTERFACE_PADRAO, arvore: { ...INTERFACE_PADRAO.arvore } },
        pastas: [{ id: this.deps.novoId(), caminho: this.caminhoGravavel(r), ultimaChave: r.chave }],
        task: { modelo: MODELO_PADRAO, vinculos: {} },
        config: {},
        // F-17: cai no workspace pedido ("Adicionar a") ou no ativo; sem workspace aberto, a visão e a carga o põem em "Geral" (R-17.20).
        workspaceId: noAtivo,
      };
    }
    this.vivos.set(projeto.id, { estado: 'disponivel', codigo: null, chave: r.chave, real: r.real, geracao: this.novaGeracao(), pendente: null });
    if (!this.gravar(this.comAtivo({ ...base, projetos: [...base.projetos.filter((p) => p.id !== projeto.id), projeto] }, projeto.id))) {
      this.vivos.delete(projeto.id);
      return falha('INESPERADO');
    }
    this.usuarioTrocou = true;
    // Fora da fila: o aviso da D-110 é informativo e não segura abrir (até 2 s de `powershell.exe`).
    void this.avisarUnidade(r.chave);
    return ok({ projetoId: projeto.id });
  }

  private async localizarAgora(id: string, caminho: string): Promise<Resultado<void>> {
    const exibicaoPedida = normalizarParaExibicao(caminho);
    void this.deps.tipoDeUnidade(exibicaoPedida).catch(() => undefined);
    const [r] = await Promise.all([this.verificarPelaSonda(caminho), this.esperarVerificacoes()]);
    if (!this.aberto(id)) return falha('NAO_ENCONTRADO');
    if (r.estado === 'indisponivel') {
      this.avisarLeitura(exibicaoPedida, r.codigo);
      return ok(undefined);
    }
    // A pasta de outro projeto aberto é recusada ("já é a pasta do projeto", D-138 (5)), como a que fica dentro dele.
    const motivo = this.motivoDeRecusa(r.chave, this.referenciaVerificada(r), id);
    if (motivo !== null) {
      this.deps.avisar({ nivel: 'erro', texto: recusaDePasta(r.exibicao, motivo) });
      return ok(undefined);
    }
    if (!this.reencontrar(id, r)) return falha('INESPERADO');
    void this.avisarUnidade(r.chave);
    return ok(undefined);
  }

  /** Grava a pasta verificada como a nova pasta do projeto (caminho e última chave) e o deixa disponível. */
  private reencontrar(id: string, r: Extract<ResultadoDaVerificacao, { estado: 'disponivel' }>): boolean {
    const vivo = this.vivos.get(id);
    const antes = vivo ? { ...vivo } : undefined;
    if (vivo) Object.assign(vivo, { estado: 'disponivel', codigo: null, chave: r.chave, real: r.real, geracao: this.novaGeracao(), pendente: null });
    const gravou = this.alterarProjeto(id, (p) => {
      const [primeira, ...demais] = p.pastas;
      if (!primeira) return p;
      return { ...p, pastas: [{ ...primeira, caminho: this.caminhoGravavel(r), ultimaChave: r.chave }, ...demais] };
    });
    if (!gravou && vivo && antes) Object.assign(vivo, antes);
    return gravou;
  }

  /**
   * Motivo de R-01.4 para recusar a pasta, nesta ordem: raiz de disco (pela chave; UNC pela D-113), pasta de dados do Mimic ou
   * dentro dela, a mesma pasta de outro aberto (só alcançável por `localizar` e pelo "Localizar" automático), dentro de projeto
   * aberto, contém projeto aberto. `null`: aceita.
   */
  private motivoDeRecusa(chave: string, nova: ReferenciaDePasta, exceto?: string): string | null {
    if (ehRaizDeDisco(chave)) return MOTIVO_RAIZ_DE_DISCO;
    if (this.naPastaDeDados(nova)) return MOTIVO_PASTA_DE_DADOS;
    const outros = this.abertos().filter((p) => p.id !== exceto);
    const igual = outros.find((p) => this.relacaoCom(nova, p) === 'igual');
    if (igual) return motivoJaEhAPastaDoProjeto(igual.nomeExibicao);
    const dentro = outros.find((p) => this.relacaoCom(nova, p) === 'dentro');
    if (dentro) return motivoDentroDoProjeto(dentro.nomeExibicao);
    const contem = outros.find((p) => this.relacaoCom(nova, p) === 'contem');
    if (contem) return motivoContemOProjeto(contem.nomeExibicao);
    return null;
  }

  // ——— Ações sobre um projeto aberto ———

  ativar(id: string): Promise<Resultado<void>> {
    if (!this.aberto(id)) return Promise.resolve(falha('NAO_ENCONTRADO'));
    return Promise.resolve(this.ativarInterno(id) ? ok(undefined) : falha('INESPERADO'));
  }

  /** Fecha (R-01.8, D-104, M-4, R-17.5): tira da barra e grava primeiro; os terminais encerram em segundo plano. */
  fechar(id: string): Promise<Resultado<void>> {
    if (!this.aberto(id)) return Promise.resolve(falha('NAO_ENCONTRADO'));
    // A visão emitida pela gravação já não tem o projeto: o vivo sai antes e volta se a gravação falhar (nada fecha).
    const eraAtivo = this.dados.projetoAtivoId === id;
    const vivo = this.vivos.get(id);
    this.vivos.delete(id);
    if (!this.gravar(this.semProjeto(this.dados, id))) {
      if (vivo) this.vivos.set(id, vivo);
      return Promise.resolve(falha('INESPERADO'));
    }
    if (eraAtivo) this.usuarioTrocou = true;
    void this.encerrarTerminais(id);
    return Promise.resolve(ok(undefined));
  }

  // ——— Workspaces (F-17, R-17.5, R-17.10) ———

  /**
   * R-17.5: ativa o workspace e, nele, o último projeto ativo; se esse não é mais dele, o primeiro da lista; se está
   * indisponível, ativa assim mesmo (R-01.11). Workspace sem projeto fica ativo e vazio. O "Geral" que só existe na visão é
   * gravado junto.
   */
  ativarWorkspace(id: string): Promise<Resultado<void>> {
    if (typeof id !== 'string' || id === '') return Promise.resolve(falha('ENTRADA_INVALIDA'));
    const base = this.comGeral();
    const workspace = base.workspaces.find((w) => w.id === id && w.aberto);
    if (!workspace) return Promise.resolve(falha('NAO_ENCONTRADO'));
    const dele = base.projetos.filter((p) => p.aberto && this.workspaceDe(base, p) === id);
    const alvo = dele.find((p) => p.id === workspace.ultimoProjetoAtivoId) ?? dele[0] ?? null;
    if (base === this.dados && base.workspaceAtivoId === id && base.projetoAtivoId === (alvo?.id ?? null)) return Promise.resolve(ok(undefined));
    const gravou = this.gravar({
      ...base,
      workspaceAtivoId: id,
      projetoAtivoId: alvo?.id ?? null,
      workspaces: base.workspaces.map((w) => (w.id === id && alvo ? { ...w, ultimoProjetoAtivoId: alvo.id } : w)),
    });
    if (!gravou) return Promise.resolve(falha('INESPERADO'));
    this.usuarioTrocou = true;
    this.escolhaDaPartidaPendente = false;
    return Promise.resolve(ok(undefined));
  }

  /** "Mover para…" (R-17.10): uma gravação, na fila única. O projeto movido que é o ativo continua ativo e leva o workspace ativo com ele. */
  moverProjeto(projetoId: string, workspaceId: string): Promise<Resultado<void>> {
    if (typeof projetoId !== 'string' || typeof workspaceId !== 'string' || projetoId === '' || workspaceId === '') return Promise.resolve(falha('ENTRADA_INVALIDA'));
    return this.naFila(() => Promise.resolve(this.moverAgora(projetoId, workspaceId)));
  }

  private moverAgora(projetoId: string, workspaceId: string): Resultado<void> {
    const base = this.comGeral();
    const projeto = base.projetos.find((p) => p.id === projetoId && p.aberto);
    const destino = base.workspaces.find((w) => w.id === workspaceId && w.aberto);
    if (!projeto || !destino) return falha('NAO_ENCONTRADO');
    const origem = this.workspaceDe(base, projeto);
    if (base === this.dados && origem === destino.id && projeto.workspaceId === destino.id) return ok(undefined);
    const ativo = base.projetoAtivoId === projetoId;
    const gravou = this.gravar({
      ...base,
      workspaceAtivoId: ativo ? destino.id : base.workspaceAtivoId,
      projetos: base.projetos.map((p) => (p.id === projetoId ? { ...p, workspaceId: destino.id } : p)),
      workspaces: base.workspaces.map((w) => {
        if (w.id === destino.id && ativo) return { ...w, ultimoProjetoAtivoId: projetoId };
        if (w.id === origem && w.ultimoProjetoAtivoId === projetoId) return { ...w, ultimoProjetoAtivoId: null };
        return w;
      }),
    });
    return gravou ? ok(undefined) : falha('INESPERADO');
  }

  /** Nome (1 a 40 caracteres visíveis), ícone, cor e tema do workspace valem na hora (R-17.10). */
  configurarWorkspace(id: string, parcial: ParcialDoWorkspace): Promise<Resultado<void>> {
    if (typeof id !== 'string' || id === '') return Promise.resolve(falha('ENTRADA_INVALIDA'));
    const lido = ParcialDoWorkspace.safeParse(parcial);
    if (!lido.success) return Promise.resolve(falha('ENTRADA_INVALIDA'));
    const { nome, ...resto } = lido.data;
    let nomeValido: string | undefined;
    if (nome !== undefined) {
      const validado = validarNome(nome);
      if (!validado.ok) return Promise.resolve(falha('ENTRADA_INVALIDA'));
      nomeValido = validado.nome;
    }
    const base = this.comGeral();
    const atual = base.workspaces.find((w) => w.id === id && w.aberto);
    if (!atual) return Promise.resolve(falha('NAO_ENCONTRADO'));
    const definidos = Object.fromEntries(Object.entries({ ...resto, nome: nomeValido }).filter(([, v]) => v !== undefined)) as Partial<WorkspaceGravado>;
    const novo: WorkspaceGravado = { ...atual, ...definidos };
    if ((Object.keys(definidos) as (keyof WorkspaceGravado)[]).every((chave) => novo[chave] === atual[chave])) return Promise.resolve(ok(undefined));
    if (!this.gravar({ ...base, workspaces: base.workspaces.map((w) => (w.id === id ? novo : w)) })) return Promise.resolve(falha('INESPERADO'));
    return Promise.resolve(ok(undefined));
  }

  /**
   * "Criar" do diálogo "Novo workspace" (R-17.9): confere de novo cada pasta marcada (a que sumiu ou foi renomeada por fora sai
   * com o aviso de leitura de F-01, a recusada por R-01.4 com o aviso de recusa), move os que estão abertos em "Geral" com o
   * mesmo id (abas e terminais seguem), pula os abertos em outro workspace (R-01.3, CA-17.19) e cria o workspace e os projetos
   * numa gravação só (R-17.20), ativando o workspace. Sem índice marcado, cria o workspace vazio; sem itens (o "Novo
   * workspace…" do "+"), também sem pasta-raiz. `pulados` conta as pastas marcadas que não entraram.
   */
  criarWorkspace(dados: DadosDoWorkspaceNovo, itens: ItensDoWorkspaceNovo | null): Promise<Resultado<{ workspaceId: string; pulados: number }>> {
    const lido = DadosDoWorkspaceNovo.safeParse(dados);
    if (!lido.success) return Promise.resolve(falha('ENTRADA_INVALIDA'));
    const nome = validarNome(lido.data.nome);
    if (!nome.ok) return Promise.resolve(falha('ENTRADA_INVALIDA'));
    if (itens !== null && typeof itens === 'object' && 'pasta' in itens) {
      if (typeof itens.pasta !== 'string' || itens.pasta === '') return Promise.resolve(falha('ENTRADA_INVALIDA'));
    } else if (itens !== null) {
      const indices: unknown = itens?.indices;
      const indicesValidos = Array.isArray(indices) && indices.every((i) => Number.isInteger(i) && (i as number) >= 0) && new Set(indices).size === indices.length;
      if (typeof itens?.resultadoId !== 'string' || itens.resultadoId === '' || !indicesValidos) return Promise.resolve(falha('ENTRADA_INVALIDA'));
    }
    return this.naFila(() => this.criarAgora({ ...lido.data, nome: nome.nome }, itens));
  }

  private async criarAgora(dados: DadosDoWorkspaceNovo, itens: ItensDoWorkspaceNovo | null): Promise<Resultado<{ workspaceId: string; pulados: number }>> {
    let raiz: string | null = null;
    let pastas: string[] = [];
    const sozinha = itens !== null && 'pasta' in itens;
    if (itens !== null && 'pasta' in itens) {
      raiz = itens.pasta;
      pastas = [itens.pasta];
    } else if (itens !== null) {
      const resultado = this.deps.resultados?.tomar(itens.resultadoId) ?? null;
      if (resultado === null) return falha('NAO_ENCONTRADO');
      if (itens.indices.some((i) => i >= resultado.pastas.length)) return falha('ENTRADA_INVALIDA');
      raiz = resultado.raiz;
      pastas = itens.indices.map((i) => resultado.pastas[i]!);
    }
    const [verificadas] = await Promise.all([Promise.all(pastas.map((c) => this.verificarPelaSonda(c))), this.esperarVerificacoes()]);
    const base = this.comGeral();
    const workspaceId = this.deps.novoId();
    const movidos = new Set<string>();
    const novos: ProjetoGravado[] = [];
    const vivosNovos = new Map<string, PastaVerificada>();
    const aceitas: Array<{ ref: ReferenciaDePasta; nome: string }> = [];
    const avisos: string[] = [];
    const cores: CorDeProjeto[] = [];
    let pulados = 0;
    for (const [indice, r] of verificadas.entries()) {
      // A pasta escolhida sozinha que sumiu: nada é gravado e o diálogo mostra o motivo (nenhum workspace vazio sobra).
      if (r.estado === 'indisponivel' && sozinha) return falha(comMotivo(r.codigo));
      if (r.estado === 'indisponivel') {
        // Review Focus: a pasta renomeada por fora sai com aviso e não vira projeto indisponível.
        pulados += 1;
        const exibicao = normalizarParaExibicao(pastas[indice]!);
        avisos.push(r.codigo === 'ACESSO_NEGADO' ? semLeitura(exibicao) : semLeitura(exibicao, motivoDe(comMotivo(r.codigo))));
        continue;
      }
      const nova = this.referenciaVerificada(r);
      // Duas marcadas que são a mesma pasta (junção) ou aninhadas: fica a primeira (R-01.3).
      const conflito = aceitas.find((a) => relacaoEntrePastas(nova, a.ref) !== null);
      if (conflito) {
        pulados += 1;
        const relacao = relacaoEntrePastas(nova, conflito.ref);
        if (relacao !== 'igual') avisos.push(recusaDePasta(r.exibicao, relacao === 'dentro' ? motivoDentroDoProjeto(conflito.nome) : motivoContemOProjeto(conflito.nome)));
        continue;
      }
      const existente = base.projetos.find((p) => p.aberto && this.relacaoCom(nova, p) === 'igual');
      if (existente) {
        // "Mover de Geral" (CA-17.14); aberto em outro workspace fica onde está (CA-17.19).
        if (ehWorkspaceGeral(this.workspaceDe(base, existente) ?? '')) {
          movidos.add(existente.id);
          aceitas.push({ ref: nova, nome: existente.nomeExibicao });
          if (existente.cor !== null) cores.push(existente.cor);
        } else if (sozinha) {
          // R-01.3: a pasta escolhida já aberta em outro workspace ativa o projeto existente, sem criar workspace.
          if (!this.ativarInterno(existente.id)) return falha('INESPERADO');
          return ok({ workspaceId: this.workspaceDe(this.dados, existente) ?? workspaceId, pulados: 1 });
        } else pulados += 1;
        continue;
      }
      const motivo = this.motivoDeRecusa(r.chave, nova);
      if (motivo !== null && sozinha) {
        // Recusa de R-01.4 (corrida com outro projeto aberto depois da classificação): o aviso de recusa, e nada é gravado.
        this.deps.avisar({ nivel: 'erro', texto: recusaDePasta(r.exibicao, motivo) });
        return falha('ENTRADA_INVALIDA');
      }
      if (motivo !== null) {
        pulados += 1;
        avisos.push(recusaDePasta(r.exibicao, motivo));
        continue;
      }
      const projeto = this.registroParaAbrir(r, nova, workspaceId, cores);
      if (projeto.cor !== null) cores.push(projeto.cor);
      novos.push(projeto);
      vivosNovos.set(projeto.id, r);
      aceitas.push({ ref: nova, nome: projeto.nomeExibicao });
    }
    const coresDosWorkspaces = base.workspaces.flatMap((w) => (w.aberto && w.cor !== null ? [w.cor] : []));
    const ids = new Set(novos.map((p) => p.id));
    const projetos = [...base.projetos.filter((p) => !ids.has(p.id)).map((p) => (movidos.has(p.id) ? { ...p, workspaceId } : p)), ...novos];
    const primeiro = projetos.find((p) => p.aberto && p.workspaceId === workspaceId)?.id ?? null;
    const workspace: WorkspaceGravado = {
      id: workspaceId,
      nome: dados.nome,
      icone: dados.icone ?? ICONE_PADRAO_DO_WORKSPACE,
      cor: dados.cor ?? proximaCor(coresDosWorkspaces),
      tema: dados.tema ?? 'padrao',
      perfil: dados.perfil ?? null,
      aberto: true,
      pastaRaiz: raiz,
      ultimoProjetoAtivoId: primeiro,
    };
    const valor: Projetos = {
      ...base,
      projetoAtivoId: primeiro,
      workspaceAtivoId: workspaceId,
      projetos,
      workspaces: [...base.workspaces.map((w) => (w.ultimoProjetoAtivoId !== null && movidos.has(w.ultimoProjetoAtivoId) ? { ...w, ultimoProjetoAtivoId: null } : w)), workspace],
    };
    for (const [id, r] of vivosNovos) this.vivos.set(id, { estado: 'disponivel', codigo: null, chave: r.chave, real: r.real, geracao: this.novaGeracao(), pendente: null });
    if (!this.gravar(valor)) {
      for (const id of vivosNovos.keys()) this.vivos.delete(id);
      return falha('INESPERADO');
    }
    this.usuarioTrocou = true;
    this.escolhaDaPartidaPendente = false;
    for (const texto of avisos) this.deps.avisar({ nivel: 'erro', texto });
    return ok({ workspaceId, pulados });
  }

  /** O registro a abrir para a pasta verificada: o fechado da mesma pasta (D-064, nome e cor guardados) ou um novo. */
  private registroParaAbrir(r: PastaVerificada, nova: ReferenciaDePasta, workspaceId: string | null, cores: CorDeProjeto[]): ProjetoGravado {
    const fechado = this.dados.projetos.find((p) => !p.aberto && p.pastas.some((pasta) => relacaoEntrePastas(nova, this.referenciaGravada(pasta)) === 'igual'));
    const pasta = { caminho: this.caminhoGravavel(r), ultimaChave: r.chave };
    if (fechado) {
      const [primeira, ...demais] = fechado.pastas;
      return { ...fechado, aberto: true, cor: fechado.cor ?? proximaCor(cores), workspaceId, pastas: primeira ? [{ ...primeira, ...pasta }, ...demais] : [{ id: this.deps.novoId(), ...pasta }] };
    }
    return {
      id: this.deps.novoId(),
      nomeExibicao: nomeSeguro(win32.basename(r.exibicao), r.real),
      cor: proximaCor(cores),
      aberto: true,
      interface: { ...INTERFACE_PADRAO, arvore: { ...INTERFACE_PADRAO.arvore } },
      pastas: [{ id: this.deps.novoId(), ...pasta }],
      task: { modelo: MODELO_PADRAO, vinculos: {} },
      config: {},
      workspaceId,
    };
  }

  /** O perfil do workspace (R-17.10, depois da confirmação de R-17.11): o nome de um perfil, ou `null` em "Nenhum". Uma gravação. */
  definirPerfil(id: string, perfil: string | null): Promise<Resultado<void>> {
    if (typeof id !== 'string' || id === '' || !NomeDePerfil.safeParse(perfil).success) return Promise.resolve(falha('ENTRADA_INVALIDA'));
    return this.naFila(() => {
      const base = this.comGeral();
      const atual = base.workspaces.find((w) => w.id === id && w.aberto);
      if (!atual) return Promise.resolve(falha('NAO_ENCONTRADO'));
      if (base === this.dados && atual.perfil === perfil) return Promise.resolve(ok(undefined));
      if (!this.gravar({ ...base, workspaces: base.workspaces.map((w) => (w.id === id ? { ...w, perfil } : w)) })) return Promise.resolve(falha('INESPERADO'));
      return Promise.resolve(ok(undefined));
    });
  }

  /**
   * "Fechar workspace" (R-17.15, depois da confirmação única da interface): fecha o workspace e todos os projetos dele numa
   * gravação; se a gravação não vai, nada fecha. Era o ativo: o seguinte na coluna, senão o anterior, fica ativo, no último
   * projeto ativo dele (R-17.5); sem outro, nenhum. Os terminais dos projetos encerram depois, em segundo plano. Guardar os
   * valores pela pasta-raiz é da parte 2 (D-313).
   */
  fecharWorkspace(id: string): Promise<Resultado<void>> {
    if (typeof id !== 'string' || id === '') return Promise.resolve(falha('ENTRADA_INVALIDA'));
    return this.naFila(() => Promise.resolve(this.fecharWorkspaceAgora(id)));
  }

  private fecharWorkspaceAgora(id: string): Resultado<void> {
    const base = this.comGeral();
    const abertos = base.workspaces.filter((w) => w.aberto);
    const posicao = abertos.findIndex((w) => w.id === id);
    if (posicao < 0) return falha('NAO_ENCONTRADO');
    const dele = new Set(base.projetos.filter((p) => p.aberto && this.workspaceDe(base, p) === id).map((p) => p.id));
    const ativoAtual = abertos.some((w) => w.id === base.workspaceAtivoId) ? base.workspaceAtivoId : abertos[0]!.id;
    let { projetoAtivoId, workspaceAtivoId } = base;
    let lembrar: { workspaceId: string; projetoId: string } | null = null;
    if (ativoAtual === id || (projetoAtivoId !== null && dele.has(projetoAtivoId))) {
      const proximo = abertos[posicao + 1] ?? abertos[posicao - 1] ?? null;
      const doProximo = proximo ? base.projetos.filter((p) => p.aberto && this.workspaceDe(base, p) === proximo.id) : [];
      const alvo = proximo ? (doProximo.find((p) => p.id === proximo.ultimoProjetoAtivoId) ?? doProximo[0] ?? null) : null;
      workspaceAtivoId = proximo?.id ?? null;
      projetoAtivoId = alvo?.id ?? null;
      if (proximo && alvo) lembrar = { workspaceId: proximo.id, projetoId: alvo.id };
    }
    const valor: Projetos = {
      ...base,
      projetoAtivoId,
      workspaceAtivoId,
      projetos: base.projetos.map((p) => (dele.has(p.id) ? { ...p, aberto: false } : p)),
      workspaces: base.workspaces.map((w) => {
        if (w.id === id) return { ...w, aberto: false };
        if (lembrar && w.id === lembrar.workspaceId) return { ...w, ultimoProjetoAtivoId: lembrar.projetoId };
        return w;
      }),
    };
    const vivos = [...dele].map((projetoId) => [projetoId, this.vivos.get(projetoId)] as const);
    for (const projetoId of dele) this.vivos.delete(projetoId);
    if (!this.gravar(valor)) {
      for (const [projetoId, vivo] of vivos) if (vivo) this.vivos.set(projetoId, vivo);
      return falha('INESPERADO');
    }
    this.usuarioTrocou = true;
    this.escolhaDaPartidaPendente = false;
    for (const projetoId of dele) void this.encerrarTerminais(projetoId);
    return ok(undefined);
  }

  /** R-17.19: o perfil pré-escolhido para "Geral"; função que falha ou nome inválido valem "Nenhum". */
  private perfilDaMigracao(): string | null {
    try {
      const perfil = this.deps.perfilPreSelecionadoDaMigracao?.() ?? null;
      return NomeDePerfil.safeParse(perfil).success ? perfil : null;
    } catch {
      return null;
    }
  }

  /**
   * "Remover da lista" (R-01.11): fecha (D-064: o registro fica fechado e guarda nome e cor) e esquece a confiança e o
   * "Manter restrito" (R-15.8, R-01.7): reaberta, a pasta começa restrita e a faixa volta.
   */
  removerDaLista(id: string): Promise<Resultado<void>> {
    if (!this.aberto(id)) return Promise.resolve(falha('NAO_ENCONTRADO'));
    if (!this.alterarProjeto(id, (p) => ({ ...p, manterRestrito: undefined, pastas: p.pastas.map((pasta) => ({ ...pasta, confianca: undefined })) }), false)) return Promise.resolve(falha('INESPERADO'));
    return this.fechar(id);
  }

  // ——— Confiança na pasta (R-15.8, D-243) ———

  /**
   * A confiança gravada que ainda vale: a pasta está disponível agora e a chave canônica (caminho real) verificada é a mesma
   * da concessão. Outra pasta (subpasta, pasta-mãe, "Localizar" para outro lugar, junção que passou a apontar para outra
   * pasta) não herda nada. O administrador é decidido por quem liga o supervisor, não aqui.
   */
  private confiancaValida(projeto: ProjetoGravado): { desde: string } | null {
    const confianca = projeto.pastas[0]?.confianca;
    const vivo = this.vivos.get(projeto.id);
    if (!confianca || !vivo || vivo.estado !== 'disponivel' || vivo.chave === null) return null;
    return comparavel(vivo.chave) === comparavel(confianca.chave) ? { desde: confianca.desde } : null;
  }

  private camposDaConfianca(projeto: ProjetoGravado): Pick<ProjetoNaBarra, 'confiavelDesde' | 'manterRestrito'> {
    const desde = this.confiancaValida(projeto)?.desde;
    return { ...(desde === undefined ? {} : { confiavelDesde: desde }), ...(projeto.manterRestrito === true ? { manterRestrito: true } : {}) };
  }

  /** A pasta do projeto aberto é confiável (sem contar o administrador). */
  confiavel(id: string): boolean {
    const projeto = this.aberto(id);
    return projeto !== undefined && this.confiancaValida(projeto) !== null;
  }

  /** "Confiar" do diálogo: grava a chave real de agora e a data. Projeto indisponível não recebe confiança. */
  confiar(id: string, agora: Date = new Date()): Resultado<void> {
    const vivo = this.vivos.get(id);
    if (!this.aberto(id) || !vivo || vivo.estado !== 'disponivel' || vivo.chave === null) return falha('NAO_ENCONTRADO');
    const chave = vivo.chave;
    if (!this.alterarProjeto(id, (p) => ({ ...p, pastas: p.pastas.map((pasta, i) => (i === 0 ? { ...pasta, confianca: { chave, desde: agora.toISOString() } } : pasta)) }))) return falha('INESPERADO');
    registrar({ nivel: 'info', origem: 'projetos', codigo: 'projetos.confianca', dados: { estado: 'concedida' } });
    return ok(undefined);
  }

  /** Revogar: apaga a confiança gravada. Quem ouve `aoMudar` encerra os servidores do projeto. */
  revogarConfianca(id: string): Resultado<void> {
    if (!this.aberto(id)) return falha('NAO_ENCONTRADO');
    if (!this.alterarProjeto(id, (p) => ({ ...p, pastas: p.pastas.map((pasta) => ({ ...pasta, confianca: undefined })) }))) return falha('INESPERADO');
    registrar({ nivel: 'info', origem: 'projetos', codigo: 'projetos.confianca', dados: { estado: 'revogada' } });
    return ok(undefined);
  }

  /** "Manter restrito" da faixa: lembrado no projeto (CA-D.5). */
  manterRestrito(id: string): Resultado<void> {
    if (!this.aberto(id)) return falha('NAO_ENCONTRADO');
    return this.alterarProjeto(id, (p) => ({ ...p, manterRestrito: true })) ? ok(undefined) : falha('INESPERADO');
  }

  renomear(id: string, nome: string): Promise<Resultado<void>> {
    if (!this.aberto(id)) return Promise.resolve(falha('NAO_ENCONTRADO'));
    const validado = validarNome(typeof nome === 'string' ? nome : '');
    if (!validado.ok) return Promise.resolve(falha('ENTRADA_INVALIDA'));
    return Promise.resolve(this.alterarProjeto(id, (p) => ({ ...p, nomeExibicao: validado.nome })) ? ok(undefined) : falha('INESPERADO'));
  }

  /** Qualquer cor da paleta, mesmo a de outro projeto (R-07.3). */
  mudarCor(id: string, cor: CorDeProjeto): Promise<Resultado<void>> {
    if (!this.aberto(id)) return Promise.resolve(falha('NAO_ENCONTRADO'));
    if (!(CORES_DE_PROJETO as readonly string[]).includes(cor)) return Promise.resolve(falha('ENTRADA_INVALIDA'));
    return Promise.resolve(this.alterarProjeto(id, (p) => ({ ...p, cor })) ? ok(undefined) : falha('INESPERADO'));
  }

  /** Grava visão, árvore, divisória e largura da árvore sem avisar os ouvintes: a interface já mudou na hora (D-108). */
  guardarInterface(id: string, parcial: ParcialDaInterface): Promise<Resultado<void>> {
    if (!this.aberto(id)) return Promise.resolve(falha('NAO_ENCONTRADO'));
    const lido = ParcialDaInterface.safeParse(parcial);
    if (!lido.success) return Promise.resolve(falha('ENTRADA_INVALIDA'));
    const { arvore, ...resto } = lido.data;
    const gravou = this.alterarProjeto(
      id,
      (p) => {
        const novaArvore = { ...p.interface.arvore };
        for (const [visao, visivel] of Object.entries(arvore ?? {})) if (visivel !== undefined) novaArvore[visao as keyof typeof novaArvore] = visivel;
        const definidos = Object.fromEntries(Object.entries(resto).filter(([, v]) => v !== undefined)) as Partial<InterfaceDoProjeto>;
        return { ...p, interface: { ...p.interface, ...definidos, arvore: novaArvore } };
      },
      false,
    );
    return Promise.resolve(gravou ? ok(undefined) : falha('INESPERADO'));
  }

  // ——— Task na branch (F-16, R-16.1) ———

  /** O modelo e os vínculos manuais do projeto aberto; `null` para projeto fechado ou desconhecido. */
  taskDe(id: string): TaskDoProjeto | null {
    return this.aberto(id)?.task ?? null;
  }

  /** "Task na branch" das configurações do projeto (R-07.3). Avisa os ouvintes: o painel de contexto refaz a descoberta. */
  definirModeloDaTask(id: string, modelo: ModeloDeTask): Resultado<void> {
    if (!this.aberto(id)) return falha('NAO_ENCONTRADO');
    if (!(MODELOS_DE_TASK as readonly string[]).includes(modelo)) return falha('ENTRADA_INVALIDA');
    return this.alterarProjeto(id, (p) => ({ ...p, task: { ...p.task, modelo } })) ? ok(undefined) : falha('INESPERADO');
  }

  /**
   * Vínculo manual da branch (R-16.1): um identificador, ou `null` para "Desvincular desta branch" (fica gravado que a branch
   * não tem task, para a do modelo não voltar sozinha, CA-16.20). Sem eco: quem pede é o painel de contexto, que já sabe.
   */
  vincularTask(id: string, branch: string, taskId: string | null): Resultado<void> {
    if (!this.aberto(id)) return falha('NAO_ENCONTRADO');
    if (!branchAceita(branch) || (taskId !== null && !identificadorValido(taskId))) return falha('ENTRADA_INVALIDA');
    const gravou = this.alterarProjeto(
      id,
      (p) => {
        // A branch vai para o fim do mapa: com o teto de vínculos, os que saem são os mexidos há mais tempo.
        const outros = Object.entries(p.task.vinculos).filter(([nome]) => nome !== branch);
        const vinculos = Object.fromEntries([...outros, [branch, taskId] as const].slice(-LIMITE_DE_VINCULOS));
        return { ...p, task: { ...p.task, vinculos } };
      },
      false,
    );
    return gravou ? ok(undefined) : falha('INESPERADO');
  }

  /** R-16.1: vínculo de branch que não existe mais é limpo. `existentes` são as branches locais de agora. Sem eco. */
  limparVinculos(id: string, existentes: ReadonlySet<string>): void {
    const projeto = this.aberto(id);
    if (!projeto) return;
    const vivos = Object.entries(projeto.task.vinculos).filter(([branch]) => existentes.has(branch));
    if (vivos.length === Object.keys(projeto.task.vinculos).length) return;
    this.alterarProjeto(id, (p) => ({ ...p, task: { ...p.task, vinculos: Object.fromEntries(vivos) } }), false);
  }

  /** "Tentar de novo": nova verificação pela sonda; a de geração anterior, se chegar depois, é descartada. */
  async tentarDeNovo(id: string): Promise<Resultado<void>> {
    if (!this.aberto(id)) return falha('NAO_ENCONTRADO');
    await this.verificar(id, true);
    return ok(undefined);
  }

  /** Leitura do principal estourou o prazo ou não achou a pasta (D-105, R-07.4): indisponível na hora. */
  marcarIndisponivel(id: string, codigo: CodigoErro): Promise<Resultado<void>> {
    if (!this.aberto(id)) return Promise.resolve(falha('NAO_ENCONTRADO'));
    const vivo = this.vivos.get(id);
    if (vivo) Object.assign(vivo, { estado: 'indisponivel', codigo: comMotivo(codigo), chave: null, real: null, geracao: this.novaGeracao(), pendente: null });
    this.emitir();
    return Promise.resolve(ok(undefined));
  }

  /**
   * D-138 (4): resolve quando o projeto não tem mais verificação em andamento (cada uma limitada pela sonda, 2 s no normal);
   * a que "Tentar de novo" põe no lugar no meio da espera também é esperada. O ativo gravado segurado como "verificando" pela
   * escolha da partida (D-137) espera também as verificações em andamento dos outros, até a escolha terminar e ele sair no
   * estado real. Projeto fechado ou desconhecido resolve na hora.
   */
  async esperarVerificacao(id: string): Promise<void> {
    for (;;) {
      const proprio = this.vivos.get(id)?.pendente;
      if (proprio) {
        await proprio;
        continue;
      }
      const outros = [...this.vivos.values()].flatMap((v) => (v.pendente ? [v.pendente] : []));
      if (this.seguradoNaPartida() !== id || outros.length === 0) return;
      await Promise.race(outros);
    }
  }

  // ——— Verificação ———

  /** Geração única do serviço (I-9): nunca se repete, nem depois de fechar e reabrir um projeto. */
  private novaGeracao(): number {
    this.geracoes += 1;
    return this.geracoes;
  }

  private verificar(id: string, emitir: boolean): Promise<void> {
    const projeto = this.aberto(id);
    const vivo = this.vivos.get(id);
    const caminho = projeto?.pastas[0]?.caminho;
    if (!vivo || caminho === undefined) return Promise.resolve();
    const geracao = this.novaGeracao();
    Object.assign(vivo, { estado: 'verificando', codigo: null, chave: null, real: null, geracao });
    const pendente = this.verificarPelaSonda(caminho).then((r) => this.aplicarVerificacao(id, geracao, r));
    vivo.pendente = pendente;
    if (emitir) this.emitir();
    return pendente;
  }

  private aplicarVerificacao(id: string, geracao: number, r: ResultadoDaVerificacao): void {
    const vivo = this.vivos.get(id);
    // Projeto fechado ou verificação mais nova (ou marcação) depois deste pedido: o resultado é velho.
    if (!vivo || vivo.geracao !== geracao) return;
    vivo.pendente = null;
    if (r.estado === 'indisponivel') {
      Object.assign(vivo, { estado: 'indisponivel', codigo: comMotivo(r.codigo), chave: null, real: null });
      this.decidirAtivoDaPartida();
      this.emitir();
      return;
    }
    const verificada = this.referenciaVerificada(r);
    if (this.naPastaDeDados(verificada)) {
      // A chave real é a pasta de dados do Mimic (junção, `subst`): fecha e conta como dado descartado.
      this.fecharPorConflito(id);
      this.decidirAtivoDaPartida();
      this.emitir();
      return;
    }
    Object.assign(vivo, { estado: 'disponivel', codigo: null, chave: r.chave, real: r.real });
    const pasta = this.aberto(id)?.pastas[0];
    if (pasta && pasta.ultimaChave !== r.chave) {
      // D-107: a última chave conhecida é gravada a cada verificação disponível.
      this.alterarProjeto(id, (p) => ({ ...p, pastas: p.pastas.map((x, i) => (i === 0 ? { ...x, ultimaChave: r.chave } : x)) }), false);
    }
    // R-01.3: dois abertos cuja chave só agora se revela igual ou aninhada (gravados por caminhos de texto diferentes) não
    // ficam os dois; fecha o mais à direita na barra, como a carga faria (D-115), e acusa em descartados.
    for (;;) {
      const ordem = this.abertos().map((p) => p.id);
      const outro = this.abertos().find((p) => p.id !== id && this.relacaoCom(verificada, p) !== null);
      if (!outro) break;
      const vitima = ordem.indexOf(outro.id) > ordem.indexOf(id) ? outro.id : id;
      this.fecharPorConflito(vitima);
      if (vitima === id) break;
    }
    this.decidirAtivoDaPartida();
    this.emitir();
  }

  /** Fecha sem ação do usuário (pasta de dados, mesma pasta de outro aberto): acusa em descartados e acerta o ativo (D-104). */
  private fecharPorConflito(id: string): void {
    const indice = this.dados.projetos.findIndex((p) => p.id === id);
    this.acusar(`projetos[${indice}].aberto`);
    const vivo = this.vivos.get(id);
    this.vivos.delete(id);
    // Sem a gravação, o projeto continua aberto como estava (a próxima partida resolve o conflito de novo, D-115).
    if (!this.gravar(this.semProjeto(this.dados, id), false) && vivo) this.vivos.set(id, vivo);
  }

  /**
   * R-01.7 (I2, I-7): se o ativo gravado der indisponível e o usuário ainda não trocou de projeto, ativa o primeiro disponível
   * na ordem da barra. Espera os anteriores na barra que ainda verificam (cada um no máximo 2 s); sem nenhum disponível, o
   * ativo gravado continua.
   */
  private decidirAtivoDaPartida(): void {
    if (!this.escolhaDaPartidaPendente) return;
    if (this.usuarioTrocou) {
      this.escolhaDaPartidaPendente = false;
      return;
    }
    const estadoDe = (id: string): EstadoDoProjeto => this.vivos.get(id)?.estado ?? 'verificando';
    const ativo = this.dados.projetoAtivoId;
    if (ativo !== null && estadoDe(ativo) === 'verificando') return;
    if (ativo !== null && estadoDe(ativo) === 'disponivel') {
      this.escolhaDaPartidaPendente = false;
      return;
    }
    // M-1: o substituto sai só do workspace ativo (R-17.5); sem disponível nele, o ativo continua.
    for (const p of this.abertosDoWorkspaceAtivo()) {
      const estado = estadoDe(p.id);
      if (estado === 'verificando') return;
      if (estado === 'disponivel') {
        this.escolhaDaPartidaPendente = false;
        this.gravar(this.comAtivo(this.dados, p.id), false);
        return;
      }
    }
    this.escolhaDaPartidaPendente = false;
  }

  private async verificarPelaSonda(caminho: string): Promise<ResultadoDaVerificacao> {
    try {
      return await this.deps.sonda.verificar(caminho);
    } catch {
      return { estado: 'indisponivel', codigo: 'INESPERADO' };
    }
  }

  /** "Mesma pasta" (D-107) só decide depois das verificações em andamento, cada uma limitada a 2 s. */
  private async esperarVerificacoes(): Promise<void> {
    await Promise.all([...this.vivos.values()].map((v) => v.pendente));
  }

  // ——— Comparação de pastas (D-107) ———

  private referenciaVerificada(r: Extract<ResultadoDaVerificacao, { estado: 'disponivel' }>): ReferenciaDePasta {
    return { caminho: comparavel(r.exibicao), chave: comparavel(r.chave) };
  }

  private referenciaGravada(pasta: ProjetoGravado['pastas'][number]): ReferenciaDePasta {
    return { caminho: comparavel(pasta.caminho), chave: pasta.ultimaChave === null ? null : comparavel(pasta.ultimaChave) };
  }

  /** Relação da pasta nova com a de um projeto aberto: chave atual, senão `ultimaChave`, senão caminho de exibição. */
  private relacaoCom(nova: ReferenciaDePasta, projeto: ProjetoGravado): ReturnType<typeof relacaoEntrePastas> {
    const vivo = this.vivos.get(projeto.id);
    for (const pasta of projeto.pastas) {
      const gravada = this.referenciaGravada(pasta);
      const referencia = vivo?.chave ? { ...gravada, chave: comparavel(vivo.chave) } : gravada;
      const relacao = relacaoEntrePastas(nova, referencia);
      if (relacao !== null) return relacao;
    }
    return null;
  }

  private naPastaDeDados(referencia: ReferenciaDePasta): boolean {
    const chave = comparavel(this.deps.chaveDaPastaDeDados);
    const relacao = relacaoEntrePastas(referencia, { caminho: chave, chave });
    return relacao === 'igual' || relacao === 'dentro';
  }

  /**
   * O caminho gravado tem de passar no esquema (absoluto e não raiz): a raiz de uma unidade `subst` grava a pasta real, com a
   * caixa do disco.
   */
  private caminhoGravavel(r: Extract<ResultadoDaVerificacao, { estado: 'disponivel' }>): string {
    return win32.parse(r.exibicao).root === r.exibicao ? r.real : r.exibicao;
  }

  // ——— Avisos e log ———

  /** F-01 e D-113: "Não foi possível ler <caminho>: <motivo>". */
  private avisarLeitura(exibicao: string, codigo: CodigoErro): void {
    const texto = codigo === 'ACESSO_NEGADO' ? semLeitura(exibicao) : semLeitura(exibicao, motivoDe(comMotivo(codigo)));
    this.deps.avisar({ nivel: 'erro', texto });
  }

  /** D-110: rede ou removível avisa; desconhecida só vai ao log. */
  private async avisarUnidade(chave: string): Promise<void> {
    let tipo: TipoDeUnidade;
    try {
      tipo = await this.deps.tipoDeUnidade(chave);
    } catch {
      tipo = 'desconhecida';
    }
    if (tipo === 'rede' || tipo === 'removivel') this.deps.avisar({ nivel: 'aviso', texto: PASTA_EM_REDE });
    else if (tipo === 'desconhecida') registrar({ nivel: 'info', origem: 'projetos', codigo: 'projetos.unidade_desconhecida' });
  }

  private async encerrarTerminais(id: string): Promise<void> {
    try {
      const pedidos = this.deps.terminais.listar(id).map((t) => {
        try {
          return this.deps.terminais.encerrar(t.id);
        } catch (erro) {
          return Promise.reject(erro);
        }
      });
      for (const resultado of await Promise.allSettled(pedidos)) {
        if (resultado.status === 'rejected') registrarErro('projetos', 'projetos.falha_ao_encerrar_terminal', resultado.reason);
      }
    } catch (erro) {
      registrarErro('projetos', 'projetos.falha_ao_encerrar_terminal', erro);
    }
  }

  // ——— Estado ———

  private abertos(): ProjetoGravado[] {
    return this.dados.projetos.filter((p) => p.aberto);
  }

  /** Os abertos do workspace ativo; sem workspace ativo aberto, todos os abertos. */
  private abertosDoWorkspaceAtivo(): ProjetoGravado[] {
    const ativo = this.workspaceAtivoAberto();
    return ativo === null ? this.abertos() : this.abertos().filter((p) => p.workspaceId === ativo);
  }

  private aberto(id: string): ProjetoGravado | undefined {
    return typeof id === 'string' ? this.dados.projetos.find((p) => p.id === id && p.aberto) : undefined;
  }

  private ativarInterno(id: string): boolean {
    // Ativar o próprio ativo não é troca: a escolha da partida (R-01.7) continua valendo.
    if (this.dados.projetoAtivoId === id) return true;
    if (!this.gravar(this.comAtivo(this.dados, id))) return false;
    this.usuarioTrocou = true;
    this.escolhaDaPartidaPendente = false;
    return true;
  }

  /** O workspace aberto de um projeto aberto: o dele, ou o primeiro aberto (R-17.20); `null` sem workspace aberto. */
  private workspaceDe(dados: Projetos, projeto: ProjetoGravado): string | null {
    const abertos = dados.workspaces.filter((w) => w.aberto);
    return abertos.find((w) => w.id === projeto.workspaceId)?.id ?? abertos[0]?.id ?? null;
  }

  private workspaceAtivoAberto(): string | null {
    const id = this.dados.workspaceAtivoId;
    return this.dados.workspaces.some((w) => w.id === id && w.aberto) ? id : null;
  }

  /**
   * O "Geral" que a visão mostra sem estar gravado (nenhum workspace aberto, projetos abertos) vira real aqui, com os mesmos
   * id, nome, ícone e tema que a visão deu; quem muda um workspace grava o valor devolvido, então a criação e a mudança são
   * uma gravação só. Com workspace aberto, devolve os dados como estão.
   */
  private comGeral(): Projetos {
    const dados = this.dados;
    if (dados.workspaces.some((w) => w.aberto) || !dados.projetos.some((p) => p.aberto)) return dados;
    const ativo = this.aberto(dados.projetoAtivoId ?? '');
    const id = idDoGeral(new Set(dados.workspaces.map((w) => w.id)));
    const geral: WorkspaceGravado = {
      id,
      nome: NOME_DO_WORKSPACE_GERAL,
      icone: ICONE_PADRAO_DO_WORKSPACE,
      cor: proximaCor([]),
      tema: temaValido(ativo?.interface.tema),
      perfil: null,
      aberto: true,
      pastaRaiz: null,
      ultimoProjetoAtivoId: ativo?.id ?? null,
    };
    return { ...dados, workspaceAtivoId: id, workspaces: [...dados.workspaces, geral], projetos: dados.projetos.map((p) => (p.aberto ? { ...p, workspaceId: id } : p)) };
  }

  /** Torna o projeto o ativo e, com workspace aberto, o workspace dele o ativo, lembrando o projeto (R-17.5). */
  private comAtivo(dados: Projetos, projetoId: string): Projetos {
    const projeto = dados.projetos.find((p) => p.id === projetoId && p.aberto);
    const workspaceId = projeto ? this.workspaceDe(dados, projeto) : null;
    if (workspaceId === null) return { ...dados, projetoAtivoId: projetoId };
    return {
      ...dados,
      projetoAtivoId: projetoId,
      workspaceAtivoId: workspaceId,
      workspaces: dados.workspaces.map((w) => (w.id === workspaceId ? { ...w, ultimoProjetoAtivoId: projetoId } : w)),
    };
  }

  /**
   * Fecha o projeto (R-17.5): se era o ativo, ativa o anterior na lista do mesmo workspace, ou o seguinte; sem nenhum, o
   * workspace fica ativo e vazio. O "último projeto ativo" do workspace nunca aponta para o projeto fechado.
   */
  private semProjeto(dados: Projetos, id: string): Projetos {
    const projeto = dados.projetos.find((p) => p.id === id && p.aberto);
    if (!projeto) return dados;
    const grupo = this.workspaceDe(dados, projeto);
    const irmaos = dados.projetos.filter((p) => p.aberto && this.workspaceDe(dados, p) === grupo).map((p) => p.id);
    const posicao = irmaos.indexOf(id);
    const eraAtivo = dados.projetoAtivoId === id;
    const sucessor = eraAtivo ? (irmaos[posicao - 1] ?? irmaos[posicao + 1] ?? null) : dados.projetoAtivoId;
    return {
      ...dados,
      projetoAtivoId: sucessor,
      projetos: dados.projetos.map((p) => (p.id === id ? { ...p, aberto: false } : p)),
      workspaces: dados.workspaces.map((w) => {
        if (w.id !== grupo) return w;
        if (eraAtivo) return { ...w, ultimoProjetoAtivoId: sucessor };
        return w.ultimoProjetoAtivoId === id ? { ...w, ultimoProjetoAtivoId: null } : w;
      }),
    };
  }

  private alterarProjeto(id: string, fn: (p: ProjetoGravado) => ProjetoGravado, emitir = true): boolean {
    return this.gravar({ ...this.dados, projetos: this.dados.projetos.map((p) => (p.id === id ? fn(p) : p)) }, emitir);
  }

  /**
   * Manda gravar o valor inteiro (exceto em somente memória) e só então o troca em memória: uma operação é uma gravação, e a
   * que falha deixa o antes no disco e na memória (CA-17.31). Devolve se gravou.
   */
  private gravar(valor: Projetos, emitir = true): boolean {
    if (!this.deps.somenteMemoria) {
      try {
        this.deps.armazem.alterar(() => valor);
      } catch (erro) {
        registrarErro('projetos', 'projetos.falha_ao_gravar', erro);
        return false;
      }
    }
    this.dados = valor;
    if (emitir) this.emitir();
    return true;
  }

  private acusar(caminho: string): void {
    if (!this.descartadosAtuais.includes(caminho)) this.descartadosAtuais.push(caminho);
  }

  private naFila<T>(fn: () => Promise<T>): Promise<T> {
    const vez = this.fila.then(fn);
    this.fila = vez.catch(() => undefined);
    return vez;
  }

  private emitir(): void {
    const visao = this.visao();
    for (const ouvinte of this.ouvintes) {
      try {
        ouvinte(visao);
      } catch {
        // Quem ouve não muda o estado dos projetos.
      }
    }
  }
}
