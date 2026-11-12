// Serviço de projetos (F-01, F-07), no processo principal: dono da lista de projetos, do projeto ativo e do estado de cada um.
// Nunca toca a pasta de um projeto: a existência é conferida pela sonda (D-106), com prazo (D-105), e o caminho real só sai por
// `raizDe` de projeto aberto e disponível. A interface nunca manda caminho para abrir (D-050): `abrirCaminho` e `localizar`
// recebem o que o seletor do principal devolveu. Nada aqui registra caminho no log.
import { win32 } from 'node:path';
import { z } from 'zod';
import { falha, motivoDe, ok, type CodigoComMotivo, type CodigoErro, type Resultado } from '../../compartilhado/erros';
import { CORES_DE_PROJETO, type CorDeProjeto } from '../../compartilhado/projetos/cores';
import type { InterfaceDoProjeto } from '../../compartilhado/projetos/interface-do-projeto';
import { DIVISORIA_MAXIMA, DIVISORIA_MINIMA } from '../../compartilhado/projetos/interface-do-projeto';
import { nomeSeguro, proximaCor, validarNome } from '../../compartilhado/projetos/regras';
import type { Aviso, EstadoDoProjeto, ProjetoNaBarra, VisaoDosProjetos } from '../../compartilhado/projetos/visao';
import {
  MOTIVO_PASTA_DE_DADOS,
  MOTIVO_RAIZ_DE_DISCO,
  PASTA_EM_REDE,
  motivoContemOProjeto,
  motivoDentroDoProjeto,
  recusaDePasta,
  semLeitura,
} from '../../compartilhado/textos';
import { ehRaizDeDisco, normalizarParaExibicao } from '../arquivos/canonico';
import type { ResultadoDaVerificacao } from '../arquivos/verificar-pasta';
import { comparavel, relacaoEntrePastas, sanearProjetos, type ReferenciaDePasta } from '../dados/carga-de-projetos';
import type { Armazem } from '../dados/armazem';
import type { ProjetoGravado, Projetos } from '../dados/esquemas';
import { registrar, registrarErro } from '../log/log';
import type { Supervisor } from '../terminais/supervisor';
import type { Sonda } from './sonda';
import type { TipoDeUnidade } from './tipo-de-unidade';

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
}

/** Estado de um projeto aberto que não é gravado. */
interface Vivo {
  estado: EstadoDoProjeto;
  codigo: CodigoComMotivo | null;
  /** Chave canônica da última verificação disponível desta geração; `null` fora de `disponivel`. */
  chave: string | null;
  /** Cresce a cada verificação ou marcação; resultado de geração antiga é descartado (I-9). */
  geracao: number;
  /** Verificação em andamento (cada uma limitada a 2 s pela sonda). */
  pendente: Promise<void> | null;
}

/** Parcial aceito em `guardarInterface`: campo fora do esquema recusa a gravação inteira (o esquema do disco é tolerante). */
const ParcialDaInterface = z.strictObject({
  visao: z.enum(['editor', 'terminal', 'dividir']).optional(),
  arvore: z.strictObject({ editor: z.boolean().optional(), terminal: z.boolean().optional(), dividir: z.boolean().optional() }).optional(),
  divisoria: z.number().min(DIVISORIA_MINIMA).max(DIVISORIA_MAXIMA).nullable().optional(),
});
export type ParcialDaInterface = z.input<typeof ParcialDaInterface>;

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

  constructor(private readonly deps: DependenciasDoServico) {
    this.dados = deps.inicial;
    this.descartadosAtuais = [...deps.descartados];
  }

  // ——— Leitura ———

  visao(): VisaoDosProjetos {
    const projetos = this.abertos().map((p): ProjetoNaBarra => {
      const pasta = p.pastas[0];
      const vivo = this.vivos.get(p.id);
      return {
        id: p.id,
        pastaId: pasta?.id ?? '',
        nome: p.nomeExibicao,
        cor: p.cor ?? proximaCor([]),
        caminho: pasta?.caminho ?? '',
        estado: vivo?.estado ?? 'verificando',
        motivo: vivo?.estado === 'indisponivel' && vivo.codigo !== null ? motivoDe(vivo.codigo) : null,
        interface: p.interface,
      };
    });
    return { projetos, ativoId: this.dados.projetoAtivoId };
  }

  aoMudar(fn: (visao: VisaoDosProjetos) => void): () => void {
    this.ouvintes.add(fn);
    return () => this.ouvintes.delete(fn);
  }

  /** Caminhos descartados na leitura e na partida (só caminhos como `projetos[2].aberto`, nunca valores). */
  descartados(): string[] {
    return [...this.descartadosAtuais];
  }

  /** Caminho real (a chave canônica) da pasta, só de projeto aberto e disponível. */
  raizDe(projetoId: string, pastaId: string): string | null {
    const projeto = this.aberto(projetoId);
    const vivo = this.vivos.get(projetoId);
    if (!projeto || !vivo || vivo.estado !== 'disponivel') return null;
    if (!projeto.pastas.some((p) => p.id === pastaId)) return null;
    return vivo.chave;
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
    const abertos = projetos.filter((p) => p.aberto);
    if (!abertos.some((p) => p.id === projetoAtivoId)) {
      const primeiro = abertos[0]?.id ?? null;
      if (primeiro !== projetoAtivoId) mudou = true;
      projetoAtivoId = primeiro;
    }
    const valor = { ...saneado.projetos, projetoAtivoId, projetos };
    if (mudou) this.gravar(valor, false);
    else this.dados = valor;

    this.escolhaDaPartidaPendente = true;
    this.usuarioTrocou = false;
    for (const p of abertos) this.vivos.set(p.id, { estado: 'verificando', codigo: null, chave: null, geracao: 0, pendente: null });
    const verificacoes = abertos.map((p) => this.verificar(p.id, false));
    this.emitir();
    await Promise.all(verificacoes);
    this.decidirAtivoDaPartida();
  }

  // ——— Abrir e localizar (fila única) ———

  abrirCaminho(caminho: string): Promise<Resultado<{ projetoId: string } | null>> {
    if (typeof caminho !== 'string' || caminho === '') return Promise.resolve(falha('ENTRADA_INVALIDA'));
    return this.naFila(() => this.abrirAgora(caminho));
  }

  localizar(id: string, caminho: string): Promise<Resultado<void>> {
    if (!this.aberto(id)) return Promise.resolve(falha('NAO_ENCONTRADO'));
    if (typeof caminho !== 'string' || caminho === '') return Promise.resolve(falha('ENTRADA_INVALIDA'));
    return this.naFila(() => this.localizarAgora(id, caminho));
  }

  private async abrirAgora(caminho: string): Promise<Resultado<{ projetoId: string } | null>> {
    const exibicaoPedida = normalizarParaExibicao(caminho);
    // Em paralelo com a sonda: aquece o cache da letra (D-110). O tipo que vale é o da chave, pedido depois.
    void this.deps.tipoDeUnidade(exibicaoPedida).catch(() => undefined);
    await this.esperarVerificacoes();
    const r = await this.verificarPelaSonda(caminho);
    if (r.estado === 'indisponivel') {
      this.avisarLeitura(exibicaoPedida, r.codigo);
      return ok(null);
    }
    const nova = this.referenciaVerificada(r);

    const existente = this.abertos().find((p) => this.relacaoCom(nova, p) === 'igual');
    if (existente) {
      this.ativarInterno(existente.id);
      return ok({ projetoId: existente.id });
    }
    const motivo = this.motivoDeRecusa(r.chave, nova);
    if (motivo !== null) {
      this.deps.avisar({ nivel: 'erro', texto: recusaDePasta(r.exibicao, motivo) });
      return ok(null);
    }

    const coresAbertas = this.abertos().flatMap((p) => (p.cor === null ? [] : [p.cor]));
    const fechado = this.dados.projetos.find((p) => !p.aberto && p.pastas.some((pasta) => relacaoEntrePastas(nova, this.referenciaGravada(pasta)) === 'igual'));
    let projeto: ProjetoGravado;
    if (fechado) {
      // Reabre com nome e cor guardados (D-064), no fim da barra.
      const [primeira, ...demais] = fechado.pastas;
      projeto = {
        ...fechado,
        aberto: true,
        cor: fechado.cor ?? proximaCor(coresAbertas),
        pastas: primeira ? [{ ...primeira, ultimaChave: r.chave }, ...demais] : [{ id: this.deps.novoId(), caminho: this.caminhoGravavel(r), ultimaChave: r.chave }],
      };
    } else {
      projeto = {
        id: this.deps.novoId(),
        nomeExibicao: nomeSeguro(win32.basename(r.exibicao), r.chave),
        cor: proximaCor(coresAbertas),
        aberto: true,
        interface: { visao: 'editor', arvore: { editor: true, terminal: false, dividir: false }, divisoria: null },
        pastas: [{ id: this.deps.novoId(), caminho: this.caminhoGravavel(r), ultimaChave: r.chave }],
        config: {},
      };
    }
    this.vivos.set(projeto.id, { estado: 'disponivel', codigo: null, chave: r.chave, geracao: 0, pendente: null });
    this.usuarioTrocou = true;
    this.gravar({ ...this.dados, projetoAtivoId: projeto.id, projetos: [...this.dados.projetos.filter((p) => p.id !== projeto.id), projeto] });
    await this.avisarUnidade(r.chave);
    return ok({ projetoId: projeto.id });
  }

  private async localizarAgora(id: string, caminho: string): Promise<Resultado<void>> {
    const exibicaoPedida = normalizarParaExibicao(caminho);
    void this.deps.tipoDeUnidade(exibicaoPedida).catch(() => undefined);
    await this.esperarVerificacoes();
    const r = await this.verificarPelaSonda(caminho);
    if (!this.aberto(id)) return falha('NAO_ENCONTRADO');
    if (r.estado === 'indisponivel') {
      this.avisarLeitura(exibicaoPedida, r.codigo);
      return ok(undefined);
    }
    // A pasta de outro projeto aberto é recusada como "dentro" dele (a relação `igual` conta como dentro, como em `estaDentro`).
    const motivo = this.motivoDeRecusa(r.chave, this.referenciaVerificada(r), id);
    if (motivo !== null) {
      this.deps.avisar({ nivel: 'erro', texto: recusaDePasta(r.exibicao, motivo) });
      return ok(undefined);
    }
    const vivo = this.vivos.get(id);
    if (vivo) Object.assign(vivo, { estado: 'disponivel', codigo: null, chave: r.chave, geracao: vivo.geracao + 1, pendente: null });
    this.alterarProjeto(id, (p) => {
      const [primeira, ...demais] = p.pastas;
      if (!primeira) return p;
      return { ...p, pastas: [{ ...primeira, caminho: this.caminhoGravavel(r), ultimaChave: r.chave }, ...demais] };
    });
    await this.avisarUnidade(r.chave);
    return ok(undefined);
  }

  /**
   * Motivo de R-01.4 para recusar a pasta, nesta ordem: raiz de disco (pela chave; UNC pela D-113), pasta de dados do Mimic ou
   * dentro dela, dentro de projeto aberto (ou a mesma pasta, em `localizar`), contém projeto aberto. `null`: aceita.
   */
  private motivoDeRecusa(chave: string, nova: ReferenciaDePasta, exceto?: string): string | null {
    if (ehRaizDeDisco(chave)) return MOTIVO_RAIZ_DE_DISCO;
    if (this.naPastaDeDados(nova)) return MOTIVO_PASTA_DE_DADOS;
    const outros = this.abertos().filter((p) => p.id !== exceto);
    const dentro = outros.find((p) => ['igual', 'dentro'].includes(this.relacaoCom(nova, p) ?? ''));
    if (dentro) return motivoDentroDoProjeto(dentro.nomeExibicao);
    const contem = outros.find((p) => this.relacaoCom(nova, p) === 'contem');
    if (contem) return motivoContemOProjeto(contem.nomeExibicao);
    return null;
  }

  // ——— Ações sobre um projeto aberto ———

  ativar(id: string): Promise<Resultado<void>> {
    if (!this.aberto(id)) return Promise.resolve(falha('NAO_ENCONTRADO'));
    this.ativarInterno(id);
    return Promise.resolve(ok(undefined));
  }

  /** Fecha (R-01.8, D-104, M-4): tira da barra e grava primeiro; os terminais encerram em segundo plano. */
  fechar(id: string): Promise<Resultado<void>> {
    const projeto = this.aberto(id);
    if (!projeto) return Promise.resolve(falha('NAO_ENCONTRADO'));
    const ordem = this.abertos().map((p) => p.id);
    const posicao = ordem.indexOf(id);
    let ativo = this.dados.projetoAtivoId;
    if (ativo === id) {
      ativo = ordem[posicao + 1] ?? ordem[posicao - 1] ?? null;
      this.usuarioTrocou = true;
    }
    this.vivos.delete(id);
    this.gravar({ ...this.dados, projetoAtivoId: ativo, projetos: this.dados.projetos.map((p) => (p.id === id ? { ...p, aberto: false } : p)) });
    void this.encerrarTerminais(id);
    return Promise.resolve(ok(undefined));
  }

  /**
   * "Remover da lista" (R-01.11): nesta fatia é o mesmo que fechar (D-064: o registro fica fechado e guarda nome e cor). A
   * confiança que R-01.7 manda esquecer ainda não existe (fatia 03 em diante).
   */
  removerDaLista(id: string): Promise<Resultado<void>> {
    return this.fechar(id);
  }

  renomear(id: string, nome: string): Promise<Resultado<void>> {
    if (!this.aberto(id)) return Promise.resolve(falha('NAO_ENCONTRADO'));
    const validado = validarNome(typeof nome === 'string' ? nome : '');
    if (!validado.ok) return Promise.resolve(falha('ENTRADA_INVALIDA'));
    this.alterarProjeto(id, (p) => ({ ...p, nomeExibicao: validado.nome }));
    return Promise.resolve(ok(undefined));
  }

  /** Qualquer cor da paleta, mesmo a de outro projeto (R-07.3). */
  mudarCor(id: string, cor: CorDeProjeto): Promise<Resultado<void>> {
    if (!this.aberto(id)) return Promise.resolve(falha('NAO_ENCONTRADO'));
    if (!(CORES_DE_PROJETO as readonly string[]).includes(cor)) return Promise.resolve(falha('ENTRADA_INVALIDA'));
    this.alterarProjeto(id, (p) => ({ ...p, cor }));
    return Promise.resolve(ok(undefined));
  }

  /** Grava visão, árvore e divisória sem avisar os ouvintes: a interface já mudou na hora (D-108). */
  guardarInterface(id: string, parcial: ParcialDaInterface): Promise<Resultado<void>> {
    if (!this.aberto(id)) return Promise.resolve(falha('NAO_ENCONTRADO'));
    const lido = ParcialDaInterface.safeParse(parcial);
    if (!lido.success) return Promise.resolve(falha('ENTRADA_INVALIDA'));
    const { arvore, ...resto } = lido.data;
    this.alterarProjeto(
      id,
      (p) => {
        const novaArvore = { ...p.interface.arvore };
        for (const [visao, visivel] of Object.entries(arvore ?? {})) if (visivel !== undefined) novaArvore[visao as keyof typeof novaArvore] = visivel;
        const definidos = Object.fromEntries(Object.entries(resto).filter(([, v]) => v !== undefined)) as Partial<InterfaceDoProjeto>;
        return { ...p, interface: { ...p.interface, ...definidos, arvore: novaArvore } };
      },
      false,
    );
    return Promise.resolve(ok(undefined));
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
    if (vivo) Object.assign(vivo, { estado: 'indisponivel', codigo: comMotivo(codigo), chave: null, geracao: vivo.geracao + 1, pendente: null });
    this.emitir();
    return Promise.resolve(ok(undefined));
  }

  // ——— Verificação ———

  private verificar(id: string, emitir: boolean): Promise<void> {
    const projeto = this.aberto(id);
    const vivo = this.vivos.get(id);
    const caminho = projeto?.pastas[0]?.caminho;
    if (!vivo || caminho === undefined) return Promise.resolve();
    const geracao = vivo.geracao + 1;
    Object.assign(vivo, { estado: 'verificando', codigo: null, chave: null, geracao });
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
      Object.assign(vivo, { estado: 'indisponivel', codigo: comMotivo(r.codigo), chave: null });
      this.decidirAtivoDaPartida();
      this.emitir();
      return;
    }
    if (this.naPastaDeDados(this.referenciaVerificada(r))) {
      // A chave real é a pasta de dados do Mimic (junção, `subst`): fecha e conta como dado descartado.
      const indice = this.dados.projetos.findIndex((p) => p.id === id);
      this.acusar(`projetos[${indice}].aberto`);
      this.vivos.delete(id);
      const ordem = this.abertos().map((p) => p.id);
      const posicao = ordem.indexOf(id);
      const ativo = this.dados.projetoAtivoId === id ? (ordem[posicao + 1] ?? ordem[posicao - 1] ?? null) : this.dados.projetoAtivoId;
      this.gravar({ ...this.dados, projetoAtivoId: ativo, projetos: this.dados.projetos.map((p) => (p.id === id ? { ...p, aberto: false } : p)) }, false);
      this.decidirAtivoDaPartida();
      this.emitir();
      return;
    }
    Object.assign(vivo, { estado: 'disponivel', codigo: null, chave: r.chave });
    const pasta = this.aberto(id)?.pastas[0];
    if (pasta && pasta.ultimaChave !== r.chave) {
      // D-107: a última chave conhecida é gravada a cada verificação disponível.
      this.alterarProjeto(id, (p) => ({ ...p, pastas: p.pastas.map((x, i) => (i === 0 ? { ...x, ultimaChave: r.chave } : x)) }), false);
    }
    this.decidirAtivoDaPartida();
    this.emitir();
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
    for (const p of this.abertos()) {
      const estado = estadoDe(p.id);
      if (estado === 'verificando') return;
      if (estado === 'disponivel') {
        this.escolhaDaPartidaPendente = false;
        this.gravar({ ...this.dados, projetoAtivoId: p.id }, false);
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

  /** O caminho gravado tem de passar no esquema (absoluto e não raiz): a raiz de uma unidade `subst` grava a pasta real. */
  private caminhoGravavel(r: Extract<ResultadoDaVerificacao, { estado: 'disponivel' }>): string {
    return win32.parse(r.exibicao).root === r.exibicao ? normalizarParaExibicao(r.chave) : r.exibicao;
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

  private aberto(id: string): ProjetoGravado | undefined {
    return typeof id === 'string' ? this.dados.projetos.find((p) => p.id === id && p.aberto) : undefined;
  }

  private ativarInterno(id: string): void {
    this.usuarioTrocou = true;
    this.escolhaDaPartidaPendente = false;
    if (this.dados.projetoAtivoId === id) return;
    this.gravar({ ...this.dados, projetoAtivoId: id });
  }

  private alterarProjeto(id: string, fn: (p: ProjetoGravado) => ProjetoGravado, emitir = true): void {
    this.gravar({ ...this.dados, projetos: this.dados.projetos.map((p) => (p.id === id ? fn(p) : p)) }, emitir);
  }

  /** Troca o valor em memória e manda gravar (exceto em somente memória). */
  private gravar(valor: Projetos, emitir = true): void {
    this.dados = valor;
    if (!this.deps.somenteMemoria) this.deps.armazem.alterar(() => valor);
    if (emitir) this.emitir();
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
