// O serviço do sino (F-18, D-316): liga a agenda das contas, a leitura da consulta, o registro dos avisos e os avisos do agente,
// e monta a visão pronta que a interface recebe (`notificacoes.mudou`). A interface só manda ids de volta. Regras daqui:
// - cada resultado da agenda: `ok` vira eventos (`eventosDaConta`) aplicados no registro; `sem-gh`, `sem-login`, `sem-acesso`
//   e `limite` viram o erro da conta; `sem-rede` é calado e, a cada 30 s, o Mimic pergunta se a rede voltou; `inesperada` não
//   muda nada do que se mostra;
// - as contas a consultar são recalculadas a cada mudança dos projetos e dos perfis;
// - grupos: um por workspace (o aviso de GitHub vai ao do primeiro projeto aberto cujo `origin` é o repositório; o de agente,
//   ao do projeto), "Outros repositórios (<login>)" por conta (sem login quando a conta não é conhecida agora, como o aviso
//   guardado com outro segredo) e "Mimic" para a versão; dentro do grupo, do mais recente ao mais antigo;
// - clique numa PR (decisão 7): entre os projetos abertos do repositório, os do workspace da conta do aviso, depois os de
//   branch igual à da PR, depois o primeiro na ordem; sem nenhum, o navegador pelo ponto único.
// No log só vai a operação e o código (`notificacoes.consulta`); login, título, nome e pasta da conta nunca.
import { PRIORIDADE_DOS_EVENTOS, type AvisoNaLista, type CodigoDoErroDaConta, type DestinoDoAviso, type GrupoDeAvisos, type TipoDeEvento, type VisaoDasNotificacoes } from '../../compartilhado/notificacoes';
import type { Resultado } from '../../compartilhado/erros';
import type { VisaoDosProjetos } from '../../compartilhado/projetos/visao';
import { GRUPO_DO_MIMIC, GRUPO_OUTROS_REPOSITORIOS, grupoOutrosRepositorios } from '../../compartilhado/textos';
import type { EstadoDoAgente } from '../arquivos/sessoes-do-claude';
import type { ServicoDePerfis } from '../identidade/perfis';
import type { EventoDeLog } from '../log/log';
import type { ServicoDeProjetos } from '../projetos/servico';
import { AgendaDasContas } from './agenda-das-contas';
import type { AvisosDoAgente } from './avisos-do-agente';
import { eventosDaConta, type ResultadoDaConsulta } from './consulta-do-github';
import { contasAConsultar, type ContaParaConsulta } from './contas-a-consultar';
import type { RegistroDeAvisos } from './registro-de-avisos';
import type { RepositoriosDosProjetos } from './repositorios-dos-projetos';

/** Depois de um `sem-rede`, de quanto em quanto tempo o Mimic pergunta se a rede voltou. */
export const INTERVALO_DA_REDE_MS = 30_000;
/** Quantos ids de aviso de terminal fechado ficam lembrados (para o clique dizer "terminal fechado"). */
const LEMBRADOS_FECHADOS = 500;

export interface DependenciasDoServicoDeNotificacoes {
  registro: Pick<RegistroDeAvisos, 'carregar' | 'contaChave' | 'aplicarConsulta' | 'avisarVersao' | 'marcarLido' | 'marcarTodos' | 'avisos' | 'aoMudar'>;
  agente: AvisosDoAgente;
  projetos: Pick<ServicoDeProjetos, 'visao' | 'aoMudar' | 'raizDe' | 'ativar'>;
  perfis: Pick<ServicoDePerfis, 'lista' | 'pastaDaConta' | 'pastaVazia' | 'aoMudar'>;
  repositorios: RepositoriosDosProjetos;
  /** A branch de agora do projeto (do estado git), para a decisão 7. */
  branch(projetoId: string): string | null;
  terminalExiste(terminalId: string): boolean;
  consultar(conta: ContaParaConsulta): Promise<ResultadoDaConsulta>;
  abrirLink(url: string): Promise<Resultado<void>>;
  online(): boolean;
  registrar(evento: EventoDeLog): void;
  agora(): number;
  agendar(fn: () => void, ms: number): () => void;
  aleatorio(): number;
}

interface EstadoDaConta {
  /** Opaca: o que a interface recebe no lugar da pasta da conta. */
  id: string;
  login: string | null;
  respondida: boolean;
  erro: { codigo: CodigoDoErroDaConta; ate: number | null } | null;
  linhaDeBase: { login: string; data: number } | null;
}

/** A mesma regra de `contasAConsultar`: Windows não diferencia caixa e a barra final não muda a pasta. */
const chaveDaConta = (pasta: string | null): string => (pasta === null ? 'padrao' : `pasta:${pasta.replace(/[\\/]+$/u, '').toLowerCase()}`);
const chaveDaPr = (dono: string, nome: string, pr: number): string => `${dono}/${nome}#${pr}`.toLowerCase();
const mesmoRepositorio = (a: { dono: string; nome: string } | null, dono: string, nome: string): boolean =>
  a !== null && a.dono.toLowerCase() === dono.toLowerCase() && a.nome.toLowerCase() === nome.toLowerCase();

export class ServicoDeNotificacoes {
  private readonly agenda: AgendaDasContas;
  private readonly ouvintes = new Set<(visao: VisaoDasNotificacoes) => void>();
  private readonly estados = new Map<string, EstadoDaConta>();
  /** `contaChave` → a conta (pela chave de `chaveDaConta`) e o login, aprendidos nas respostas boas. Só em memória. */
  private readonly contasPorChave = new Map<string, { conta: string; login: string }>();
  /** `dono/nome#n` → branch da PR (decisão 7), só em memória. */
  private readonly branchesDasPrs = new Map<string, string>();
  private readonly fechados = new Set<string>();
  private contas: ContaParaConsulta[] = [];
  private abertos: Set<string>;
  private iniciado = false;
  private encerrado = false;
  private numeroDaConta = 0;
  private visivelId: string | null = null;
  private foco = false;
  private esperandoRede: (() => void) | null = null;
  private ultimaEmitida = '';
  /** A versão nova que chegou antes do registro carregar: avisada logo depois. */
  private versaoPendente: string | null = null;

  constructor(private readonly deps: DependenciasDoServicoDeNotificacoes) {
    this.agenda = new AgendaDasContas({
      consultar: (conta) => deps.consultar(conta),
      aoResultado: (conta, resultado) => this.resultado(conta, resultado),
      agora: deps.agora,
      agendar: deps.agendar,
      aleatorio: deps.aleatorio,
    });
    this.abertos = new Set(deps.projetos.visao().projetos.map((p) => p.id));
    deps.projetos.aoMudar((visao) => this.projetosMudaram(visao));
    deps.perfis.aoMudar(() => this.atualizarContas());
    deps.registro.aoMudar(() => this.emitir());
    deps.agente.aoMudar(() => this.emitir());
  }

  /** Lê o registro (antes de qualquer gravação dele) e começa as consultas. */
  async iniciar(): Promise<void> {
    if (this.iniciado || this.encerrado) return;
    await this.deps.registro.carregar();
    if (this.encerrado) return;
    this.iniciado = true;
    if (this.versaoPendente !== null) this.deps.registro.avisarVersao(this.versaoPendente);
    this.versaoPendente = null;
    this.atualizarContas();
    await this.atualizarRepositorios();
  }

  encerrar(): void {
    this.encerrado = true;
    this.agenda.encerrar();
    this.esperandoRede?.();
    this.esperandoRede = null;
  }

  aoMudar(fn: (visao: VisaoDasNotificacoes) => void): () => void {
    this.ouvintes.add(fn);
    return () => this.ouvintes.delete(fn);
  }

  // ——— Entradas do principal ———

  agenteMudou(terminal: { id: string; projetoId: string }, status: EstadoDoAgente | null): void {
    this.deps.agente.status(terminal, status);
  }

  terminalSaiu(terminalId: string): void {
    this.lembrarFechados((a) => a.terminalId === terminalId);
    this.deps.agente.terminalSaiu(terminalId);
  }

  janelaComFoco(foco: boolean): void {
    this.foco = foco;
    this.deps.agente.visivel(this.visivelId, foco);
  }

  /** A branch de algum projeto mudou: o repositório dele é relido. */
  gitMudou(): void {
    void this.atualizarRepositorios();
  }

  retomou(): void {
    this.agenda.retomou();
  }

  versaoNova(versao: string): void {
    if (!this.iniciado) this.versaoPendente = versao;
    else this.deps.registro.avisarVersao(versao);
  }

  consultarAgora(): Promise<void> {
    return this.agenda.consultarAgora();
  }

  // ——— Canais ———

  marcarLido(avisoId: string): boolean {
    return this.deps.agente.marcarLido(avisoId) || (this.iniciado && this.deps.registro.marcarLido(avisoId));
  }

  marcarTodos(): void {
    if (this.iniciado) this.deps.registro.marcarTodos();
    for (const aviso of this.deps.agente.avisos()) this.deps.agente.marcarLido(aviso.id);
  }

  /** O terminal que a interface mostra; `false` (e nenhum visível) para um terminal que não existe. */
  terminalVisivel(terminalId: string | null): boolean {
    const existe = terminalId === null || this.deps.terminalExiste(terminalId);
    this.visivelId = existe ? terminalId : null;
    this.deps.agente.visivel(this.visivelId, this.foco);
    return existe;
  }

  async abrir(avisoId: string): Promise<DestinoDoAviso> {
    const visao = this.deps.projetos.visao();
    const doAgente = this.deps.agente.avisos().find((a) => a.id === avisoId);
    if (doAgente) {
      const projeto = visao.projetos.find((p) => p.id === doAgente.projetoId);
      if (!projeto || !this.deps.terminalExiste(doAgente.terminalId)) {
        this.terminalSaiu(doAgente.terminalId);
        return { tipo: 'terminal-fechado' };
      }
      this.deps.agente.marcarLido(avisoId);
      await this.deps.projetos.ativar(projeto.id);
      return { tipo: 'terminal', workspaceId: projeto.workspaceId, projetoId: projeto.id, terminalId: doAgente.terminalId };
    }
    if (this.fechados.has(avisoId)) return { tipo: 'terminal-fechado' };
    // Antes de o registro carregar, nada dele vale (e nada dele é gravado).
    const guardado = this.iniciado ? this.deps.registro.avisos().find((a) => a.id === avisoId) : undefined;
    if (!guardado) return { tipo: 'nao-encontrado' };
    this.deps.registro.marcarLido(avisoId);
    if (guardado.tipo === 'versao') return { tipo: 'configuracoes' };

    const candidatos = visao.projetos.filter((p) => mesmoRepositorio(this.deps.repositorios.de(p.id), guardado.dono, guardado.nome));
    if (candidatos.length === 0) {
      const aberto = await this.deps.abrirLink(`https://github.com/${guardado.dono}/${guardado.nome}/pull/${guardado.pr}`);
      return { tipo: 'navegador', aberto: aberto.ok };
    }
    // Conta que não casa mais (segredo novo, conta removida): só o `origin` e a ordem decidem.
    const conta = this.contasPorChave.get(guardado.contaChave)?.conta ?? null;
    const daConta = new Set(visao.workspaces.filter((w) => conta !== null && chaveDaConta(this.deps.perfis.pastaDaConta(w.perfil)) === conta).map((w) => w.id));
    const branchDaPr = this.branchesDasPrs.get(chaveDaPr(guardado.dono, guardado.nome, guardado.pr)) ?? null;
    const peso = (p: (typeof candidatos)[number]): number =>
      (daConta.has(p.workspaceId) ? 0 : 2) + (branchDaPr !== null && this.deps.branch(p.id) === branchDaPr ? 0 : 1);
    const escolhido = candidatos.reduce((melhor, p) => (peso(p) < peso(melhor) ? p : melhor));
    await this.deps.projetos.ativar(escolhido.id);
    return { tipo: 'pr-no-projeto', workspaceId: escolhido.workspaceId, projetoId: escolhido.id };
  }

  visao(): VisaoDasNotificacoes {
    const projetos = this.deps.projetos.visao();
    const avisos = new Map<string, AvisoNaLista[]>();
    const outros = new Map<string, string>();
    const no = (grupo: string, aviso: AvisoNaLista): void => {
      const lista = avisos.get(grupo) ?? [];
      lista.push(aviso);
      avisos.set(grupo, lista);
    };

    for (const guardado of this.deps.registro.avisos()) {
      const quando = Date.parse(guardado.atualizado);
      if (guardado.tipo === 'versao') {
        no('mimic', { id: guardado.id, tipo: 'versao', contagens: {}, projeto: null, repositorio: null, pr: null, versao: guardado.versao, quando, lido: guardado.lido });
        continue;
      }
      const projeto = projetos.projetos.find((p) => mesmoRepositorio(this.deps.repositorios.de(p.id), guardado.dono, guardado.nome)) ?? null;
      const tipo: TipoDeEvento = PRIORIDADE_DOS_EVENTOS.find((t) => (guardado.contagens[t] ?? 0) > 0) ?? 'comentario';
      const aviso: AvisoNaLista = { id: guardado.id, tipo, contagens: { ...guardado.contagens }, projeto: projeto?.id ?? null, repositorio: `${guardado.dono}/${guardado.nome}`, pr: guardado.pr, versao: null, quando, lido: guardado.lido };
      if (projeto) no(`ws:${projeto.workspaceId}`, aviso);
      else {
        const login = this.contasPorChave.get(guardado.contaChave)?.login;
        outros.set(guardado.contaChave, login === undefined ? GRUPO_OUTROS_REPOSITORIOS : grupoOutrosRepositorios(login));
        no(`outros:${guardado.contaChave}`, aviso);
      }
    }
    for (const doAgente of this.deps.agente.avisos()) {
      const projeto = projetos.projetos.find((p) => p.id === doAgente.projetoId);
      if (!projeto) continue;
      no(`ws:${projeto.workspaceId}`, { id: doAgente.id, tipo: 'agente', contagens: {}, projeto: projeto.id, repositorio: null, pr: null, versao: null, quando: doAgente.quando, lido: doAgente.lido });
    }

    const grupos: GrupoDeAvisos[] = [];
    const pegar = (chave: string): AvisoNaLista[] => (avisos.get(chave) ?? []).sort((a, b) => b.quando - a.quando);
    for (const w of projetos.workspaces) {
      const lista = pegar(`ws:${w.id}`);
      if (lista.length > 0) grupos.push({ id: w.id, tipo: 'workspace', rotulo: w.nome, avisos: lista });
    }
    // As contas na ordem das consultas; as desconhecidas agora por último.
    const ordem = (contaChave: string): number => {
      const conta = this.contasPorChave.get(contaChave)?.conta;
      const i = this.contas.findIndex((c) => chaveDaConta(c.pasta) === conta);
      return i < 0 ? Number.MAX_SAFE_INTEGER : i;
    };
    for (const contaChave of [...outros.keys()].sort((a, b) => ordem(a) - ordem(b) || a.localeCompare(b))) {
      grupos.push({ id: `outros-${contaChave}`, tipo: 'outros', rotulo: outros.get(contaChave) as string, avisos: pegar(`outros:${contaChave}`) });
    }
    const daVersao = pegar('mimic');
    if (daVersao.length > 0) grupos.push({ id: 'mimic', tipo: 'mimic', rotulo: GRUPO_DO_MIMIC, avisos: daVersao });

    const todos = grupos.flatMap((g) => g.avisos);
    const estados = this.contas.map((c) => ({ conta: c, estado: this.estados.get(c.chave) }));
    return {
      naoLidos: todos.filter((a) => !a.lido).length,
      buscando: todos.length === 0 && estados.some(({ estado }) => !estado?.respondida),
      erros: estados.flatMap(({ conta, estado }) =>
        estado?.erro ? [{ chave: estado.id, codigo: estado.erro.codigo, login: estado.erro.codigo === 'sem-gh' || estado.erro.codigo === 'sem-login' ? null : estado.login, perfil: conta.perfil, ate: estado.erro.ate }] : [],
      ),
      linhasDeBase: estados.flatMap(({ estado }) => (estado?.linhaDeBase ? [{ ...estado.linhaDeBase }] : [])),
      grupos,
    };
  }

  // ——— Por dentro ———

  private resultado(conta: ContaParaConsulta, resultado: ResultadoDaConsulta): void {
    let estado = this.estados.get(conta.chave);
    if (!estado) {
      estado = { id: `conta-${(this.numeroDaConta += 1)}`, login: null, respondida: false, erro: null, linhaDeBase: null };
      this.estados.set(conta.chave, estado);
    }
    let codigo: string = resultado.tipo;
    if (resultado.tipo === 'ok') {
      const lidos = eventosDaConta(resultado.corpo, conta.owners);
      if (lidos === null) codigo = 'inesperada';
      else {
        const contaChave = this.deps.registro.contaChave(lidos.login);
        const daPasta = chaveDaConta(conta.pasta);
        // Outro login na mesma pasta: a `contaChave` antiga não é mais desta conta (vira desconhecida).
        for (const [chave, conhecida] of this.contasPorChave) if (conhecida.conta === daPasta && chave !== contaChave) this.contasPorChave.delete(chave);
        this.contasPorChave.set(contaChave, { conta: daPasta, login: lidos.login });
        for (const [pr, branch] of lidos.branches) this.branchesDasPrs.set(pr.toLowerCase(), branch);
        const aplicada = this.deps.registro.aplicarConsulta(lidos.login, resultado.data, lidos.eventos);
        if (aplicada.linhaDeBase) estado.linhaDeBase = { login: lidos.login, data: resultado.data };
        estado.login = lidos.login;
        estado.erro = null;
      }
      estado.respondida = true;
    } else if (resultado.tipo === 'limite') {
      estado.erro = { codigo: 'limite', ate: resultado.ate };
      estado.respondida = true;
    } else if (resultado.tipo === 'sem-gh' || resultado.tipo === 'sem-login' || resultado.tipo === 'sem-acesso') {
      estado.erro = { codigo: resultado.tipo, ate: null };
      estado.respondida = true;
    } else if (resultado.tipo === 'sem-rede') {
      this.esperarRede();
    } else {
      estado.respondida = true;
    }
    this.deps.registrar({ nivel: codigo === 'ok' || codigo === 'sem-rede' ? 'info' : 'aviso', origem: 'notificacoes', codigo: 'notificacoes.consulta', dados: { estado: codigo } });
    this.emitir();
  }

  /** Depois de um `sem-rede`: a cada 30 s, se a rede voltou, a agenda marca uma consulta por conta. */
  private esperarRede(): void {
    if (this.esperandoRede !== null || this.encerrado) return;
    const tentar = (): void => {
      this.esperandoRede = this.deps.agendar(() => {
        this.esperandoRede = null;
        if (this.encerrado) return;
        let online: boolean;
        try {
          online = this.deps.online();
        } catch {
          online = false;
        }
        if (online) this.agenda.redeVoltou();
        else tentar();
      }, INTERVALO_DA_REDE_MS);
    };
    tentar();
  }

  private projetosMudaram(visao: VisaoDosProjetos): void {
    const agora = new Set(visao.projetos.map((p) => p.id));
    for (const id of this.abertos) {
      if (agora.has(id)) continue;
      this.lembrarFechados((a) => a.projetoId === id);
      this.deps.agente.projetoFechou(id);
    }
    this.abertos = agora;
    this.atualizarContas();
    void this.atualizarRepositorios();
  }

  private atualizarContas(): void {
    if (!this.iniciado || this.encerrado) return;
    this.contas = contasAConsultar(this.deps.projetos.visao(), this.deps.perfis);
    const chaves = new Set(this.contas.map((c) => c.chave));
    for (const chave of [...this.estados.keys()]) if (!chaves.has(chave)) this.estados.delete(chave);
    // Conta que saiu de todos os workspaces (ou `ghdir` apontado para outra pasta): os avisos dela passam a ser de conta
    // desconhecida ("Outros repositórios" sem login, clique só pelo `origin`).
    const pastas = new Set(this.contas.map((c) => chaveDaConta(c.pasta)));
    for (const [chave, conhecida] of this.contasPorChave) if (!pastas.has(conhecida.conta)) this.contasPorChave.delete(chave);
    this.agenda.definirContas(this.contas);
    this.emitir();
  }

  private async atualizarRepositorios(): Promise<void> {
    if (!this.iniciado || this.encerrado) return;
    const lista = this.deps.projetos
      .visao()
      .projetos.map((p) => ({ id: p.id, raiz: this.deps.projetos.raizDe(p.id, p.pastaId) }))
      .filter((p): p is { id: string; raiz: string } => p.raiz !== null);
    await this.deps.repositorios.atualizar(lista);
    this.emitir();
  }

  private lembrarFechados(filtro: (aviso: { terminalId: string; projetoId: string }) => boolean): void {
    for (const aviso of this.deps.agente.avisos()) if (filtro(aviso)) this.fechados.add(aviso.id);
    while (this.fechados.size > LEMBRADOS_FECHADOS) this.fechados.delete(this.fechados.values().next().value as string);
  }

  private emitir(): void {
    if (this.ouvintes.size === 0) return;
    const visao = this.visao();
    const texto = JSON.stringify(visao);
    if (texto === this.ultimaEmitida) return;
    this.ultimaEmitida = texto;
    for (const ouvinte of [...this.ouvintes]) {
      try {
        ouvinte(visao);
      } catch {
        // Quem ouve não muda o serviço.
      }
    }
  }
}
