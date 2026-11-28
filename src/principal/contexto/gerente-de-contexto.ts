// Gerente do painel de contexto (F-16): para cada projeto aberto com git lido, sabe a branch, a task em pauta (pelo modelo
// da branch ou pelo vínculo manual, R-16.1) e a PR da branch, e decide quando buscar cada uma (R-16.5):
//   - a task do chip sai só do nome da branch e dos dados do Mimic, sem rede, a cada mudança do estado git;
//   - a PR é procurada quando o projeto fica ativo pela primeira vez e a cada troca de branch, sem bloquear ninguém; o
//     gerente só começa depois que o Mimic está utilizável (o `index.ts` o inicia junto com a leitura de git);
//   - a task é buscada no ClickUp quando o painel abre; depois, pelo botão "Atualizar" e a cada 2 minutos, só para o projeto
//     ativo, com a janela visível e o painel aberto, e uma vez ao voltar.
// O conteúdo fica só em memória, por projeto e branch (trocar de projeto ou voltar à branch mostra na hora o que já se
// tinha); nada dele vai a disco nem ao log (R-16.8). Resposta de pedido antigo — branch, task ou projeto trocado no meio — é
// descartada pela geração. Nada aqui lança para fora.
import {
  branchAceita,
  identificadorDoColado,
  identificadorNaBranch,
  INTERVALO_DE_ATUALIZACAO_MS,
  LIMITE_DE_COMENTARIOS,
  MODELO_PADRAO,
  type ContextoDoProjeto,
  type ModeloDeTask,
  type MotivoDaTask,
  type MudancaDoContexto,
  type PrDoPainel,
  type PrNoContexto,
  type TaskDoPainel,
  type TaskNoContexto,
} from '../../compartilhado/contexto/contrato';
import { partesDoGit, type EstadoDoGit } from '../../compartilhado/git/estado';
import type { VisaoDosProjetos } from '../../compartilhado/projetos/visao';
import type { GerenteDeGit } from '../git/gerente-de-git';
import type { LeitorDeRemoto } from '../git/remoto';
import type { LeitorDePr } from '../github/pr-do-github';
import { registrarErro } from '../log/log';
import type { ServicoDeProjetos } from '../projetos/servico';
import { novoOrcamento, type ClienteDoClickUp } from '../rede/clickup';
import type { CofreDoClickUp } from './cofre-do-clickup';
import { comentariosDaResposta, TAMANHO_DA_PAGINA_DE_COMENTARIOS, taskDaResposta, workspaceDaTask, workspacesDaResposta } from './task-do-clickup';

export interface DependenciasDoGerenteDeContexto {
  servico: Pick<ServicoDeProjetos, 'visao' | 'aoMudar' | 'raizDe' | 'taskDe' | 'definirModeloDaTask' | 'vincularTask' | 'limparVinculos'>;
  git: Pick<GerenteDeGit, 'estado' | 'aoMudar'>;
  cofre: Pick<CofreDoClickUp, 'estado' | 'token' | 'marcarRecusado' | 'aoMudar'>;
  clickup: ClienteDoClickUp;
  remoto: LeitorDeRemoto;
  prs: LeitorDePr;
  /**
   * R-17.12: a pasta do `gh` da conta do perfil do workspace do projeto (nula = a pasta padrão; perfil inválido, a pasta vazia do
   * Mimic), resolvida a cada busca. Padrão: a pasta padrão.
   */
  pastaDoGh?(projetoId: string): string | null;
  /** A janela está na tela (nem minimizada nem escondida)? Com ela fora, nenhum pedido automático sai (CA-16.18). */
  janelaVisivel(): boolean;
  agora?: () => number;
  /** O intervalo da atualização automática (padrão: 2 minutos). */
  intervaloMs?: number;
}

export interface GerenteDeContexto {
  iniciar(): void;
  contexto(projetoId: string): ContextoDoProjeto | null;
  aoMudar(ouvinte: (m: MudancaDoContexto) => void): () => void;
  /** `forcar`: "Atualizar" e "Tentar de novo". Sem ele: o painel abriu (busca só o que falta ou está velho). */
  atualizar(projetoId: string, forcar: boolean): void;
  /** Vínculo manual da branch atual; devolve se o texto colado foi aceito. */
  vincular(projetoId: string, colado: string): boolean;
  desvincular(projetoId: string): void;
  definirModelo(projetoId: string, modelo: ModeloDeTask): void;
  /** O endereço de "Abrir no ClickUp" e de "Abrir no GitHub", montado aqui do que foi validado (R-16.8); `null` sem o que abrir. */
  enderecoDe(projetoId: string, destino: 'clickup' | 'github'): string | null;
  /** A janela voltou a ficar visível: atualiza uma vez, se uma volta do intervalo foi perdida (R-16.5). */
  janelaVoltou(): void;
  encerrar(): void;
}

interface Repositorio {
  dono: string;
  nome: string;
}

/** O que se guarda de uma branch de um projeto, só em memória. */
interface Lembrado {
  task?: { id: string; conteudo: TaskDoPainel; em: number };
  pr?: { situacao: NonNullable<PrNoContexto['situacao']>; conteudo: PrDoPainel | null; em: number; repositorio: Repositorio | null };
}

interface Acompanhado {
  projetoId: string;
  comGit: boolean;
  branch: string | null;
  nomeDaBranch: string | null;
  /** Sobe a cada troca de branch (ou de git): o que voltar de pedido de geração antiga é descartado. */
  geracao: number;
  task: TaskNoContexto;
  pr: PrNoContexto;
  repositorio: Repositorio | null;
  buscandoTask: boolean;
  buscandoPr: boolean;
  /** Nova tentativa marcada para quando o limite do ClickUp deixar. */
  retentativa: ReturnType<typeof setTimeout> | null;
}

const TASK_VAZIA: TaskNoContexto = { id: null, origem: null, semToken: false, carregando: false, conteudo: null, atualizadoEm: null, erro: null, esperarAte: null };
const PR_VAZIA: PrNoContexto = { situacao: null, numero: null, carregando: false, conteudo: null, atualizadoEm: null, erro: null };

/** Os estados git em que há uma branch com nome (em HEAD destacado, rebase e merge o painel não procura task nem PR). */
const COM_BRANCH: ReadonlySet<EstadoDoGit['tipo']> = new Set(['branch', 'so-local', 'remoto-apagado', 'sem-commits']);
const SEM_REPOSITORIO: ReadonlySet<EstadoDoGit['tipo']> = new Set(['sem-git', 'git-nao-encontrado', 'indisponivel']);

export function criarGerenteDeContexto(deps: DependenciasDoGerenteDeContexto): GerenteDeContexto {
  const agora = deps.agora ?? (() => Date.now());
  const intervaloMs = deps.intervaloMs ?? INTERVALO_DE_ATUALIZACAO_MS;
  const acompanhados = new Map<string, Acompanhado>();
  const memoria = new Map<string, Lembrado>();
  /** Nomes dos workspaces do token em uso, por identificador: um pedido a menos nas atualizações seguintes. */
  let workspaces = new Map<string, string>();
  const ouvintes = new Set<(m: MudancaDoContexto) => void>();
  const desligar: Array<() => void> = [];
  let relogio: ReturnType<typeof setTimeout> | null = null;
  let voltaPerdida = false;
  let ativoId: string | null = null;
  let iniciado = false;
  let encerrado = false;

  const chave = (projetoId: string, branch: string): string => `${projetoId}\u0000${branch}`;
  const lembrado = (a: Acompanhado): Lembrado | undefined => (a.branch === null ? undefined : memoria.get(chave(a.projetoId, a.branch)));
  const lembrar = (a: Acompanhado, parte: Partial<Lembrado>): void => {
    if (a.branch !== null) memoria.set(chave(a.projetoId, a.branch), { ...lembrado(a), ...parte });
  };

  const retrato = (a: Acompanhado): ContextoDoProjeto => ({
    projetoId: a.projetoId,
    comGit: a.comGit,
    branch: a.branch,
    nomeDaBranch: a.nomeDaBranch,
    modelo: deps.servico.taskDe(a.projetoId)?.modelo ?? MODELO_PADRAO,
    task: a.task,
    pr: a.pr,
  });

  const emitir = (projetoId: string, contexto: ContextoDoProjeto | null): void => {
    if (encerrado) return;
    for (const ouvinte of [...ouvintes]) {
      try {
        ouvinte({ projetoId, contexto });
      } catch (erro) {
        registrarErro('contexto', 'contexto.ouvinte', erro);
      }
    }
  };
  const publicar = (a: Acompanhado): void => emitir(a.projetoId, retrato(a));

  const interfaceDe = (projetoId: string) => deps.servico.visao().projetos.find((p) => p.id === projetoId)?.interface;
  const painelAberto = (projetoId: string): boolean => interfaceDe(projetoId)?.painelAberto === true;
  const ehAtivo = (projetoId: string): boolean => deps.servico.visao().ativoId === projetoId;

  const pastasDeProjeto = (): string[] =>
    deps.servico
      .visao()
      .projetos.map((p) => deps.servico.raizDe(p.id, p.pastaId))
      .filter((raiz): raiz is string => raiz !== null);
  const raizDe = (projetoId: string): string | null => {
    const projeto = deps.servico.visao().projetos.find((p) => p.id === projetoId);
    return projeto ? deps.servico.raizDe(projeto.id, projeto.pastaId) : null;
  };

  const cancelarRetentativa = (a: Acompanhado): void => {
    if (a.retentativa !== null) clearTimeout(a.retentativa);
    a.retentativa = null;
  };

  /** A task em pauta da branch, sem rede (R-16.1): o vínculo manual vence o modelo; branch desvinculada fica sem task. */
  const resolverTask = (a: Acompanhado): void => {
    const dados = deps.servico.taskDe(a.projetoId);
    let id: string | null = null;
    let origem: TaskNoContexto['origem'] = null;
    if (a.branch !== null && dados) {
      if (Object.hasOwn(dados.vinculos, a.branch)) {
        id = dados.vinculos[a.branch] ?? null;
        origem = id === null ? null : 'manual';
      } else {
        id = identificadorNaBranch(a.branch, dados.modelo);
        origem = id === null ? null : 'modelo';
      }
    }
    const guardada = lembrado(a)?.task;
    const daMesma = guardada && guardada.id === id ? guardada : undefined;
    const cofre = deps.cofre.estado();
    a.task = {
      ...TASK_VAZIA,
      id,
      origem,
      semToken: !cofre.temToken,
      conteudo: cofre.temToken ? (daMesma?.conteudo ?? null) : null,
      atualizadoEm: cofre.temToken ? (daMesma?.em ?? null) : null,
      erro: id !== null && cofre.temToken && cofre.recusado ? 'token-recusado' : null,
    };
  };

  /** Busca a task no ClickUp: a task, o nome do workspace (uma vez por token) e as páginas de comentários que o teto deixa. */
  const buscarTask = (a: Acompanhado): void => {
    const id = a.task.id;
    if (encerrado || id === null || a.buscandoTask) return;
    const cofre = deps.cofre.estado();
    const token = deps.cofre.token();
    if (token === null) {
      // Sem token, ou token recusado: nenhum pedido sai até ele ser informado ou trocado (CA-16.5), e nada abre sozinho.
      a.task = { ...a.task, semToken: !cofre.temToken, erro: cofre.temToken ? 'token-recusado' : null, carregando: false };
      publicar(a);
      return;
    }
    const geracao = a.geracao;
    const aindaVale = (): boolean => !encerrado && acompanhados.get(a.projetoId) === a && a.geracao === geracao && a.task.id === id;
    const falhar = (motivo: MotivoDaTask, esperaS?: number): void => {
      if (motivo === 'token-recusado') deps.cofre.marcarRecusado();
      const esperarAte = motivo === 'limite' ? agora() + (esperaS ?? 60) * 1_000 : null;
      a.task = { ...a.task, carregando: false, erro: motivo, esperarAte };
      cancelarRetentativa(a);
      if (esperarAte !== null) {
        // R-16.5: espera o tempo indicado e tenta de novo, se o painel deste projeto ainda estiver em uso.
        a.retentativa = setTimeout(() => {
          a.retentativa = null;
          if (!aindaVale()) return;
          a.task = { ...a.task, esperarAte: null };
          if (ehAtivo(a.projetoId) && painelAberto(a.projetoId) && deps.janelaVisivel()) buscarTask(a);
          else publicar(a);
        }, Math.max(0, esperarAte - agora()) + 250);
      }
      publicar(a);
    };

    const esperando = deps.clickup.esperandoAte();
    if (esperando !== null) return falhar('limite', Math.ceil((esperando - agora()) / 1_000));

    a.buscandoTask = true;
    cancelarRetentativa(a);
    a.task = { ...a.task, semToken: false, carregando: true, esperarAte: null };
    publicar(a);
    void (async () => {
      const orcamento = novoOrcamento();
      const resposta = await deps.clickup.pedir({ operacao: 'task', taskId: id }, token, orcamento);
      if (resposta.tipo === 'falha') return aindaVale() ? falhar(resposta.motivo, resposta.esperaS) : undefined;
      const base = taskDaResposta(resposta.corpo, agora());
      if (base === null || base.id !== id) return aindaVale() ? falhar('inesperada') : undefined;

      // O nome do workspace: da lista guardada; sem ela, um pedido. Falhando, a task aparece sem o nome.
      const idDoWorkspace = workspaceDaTask(resposta.corpo);
      if (idDoWorkspace !== null && !workspaces.has(idDoWorkspace)) {
        const lista = await deps.clickup.pedir({ operacao: 'workspaces' }, token, orcamento);
        if (lista.tipo === 'ok') workspaces = workspacesDaResposta(lista.corpo);
      }

      // Comentários, dos mais recentes aos mais antigos, enquanto a página vem cheia e o teto de pedidos deixa.
      const comentarios: TaskDoPainel['comentarios'] = [];
      let cursor: { quando: number; id: string } | undefined;
      let maisComentarios = false;
      while (orcamento.restantes > 0 && comentarios.length < LIMITE_DE_COMENTARIOS) {
        const pagina = await deps.clickup.pedir(cursor ? { operacao: 'comentarios', taskId: id, depoisDe: cursor } : { operacao: 'comentarios', taskId: id }, token, orcamento);
        if (pagina.tipo === 'falha') {
          // A task já está em mãos: mostra o que veio e avisa que pode haver mais.
          maisComentarios = true;
          break;
        }
        const lida = comentariosDaResposta(pagina.corpo);
        comentarios.push(...lida.comentarios);
        maisComentarios = lida.recebidos >= TAMANHO_DA_PAGINA_DE_COMENTARIOS;
        if (!maisComentarios || lida.cursor === null) break;
        cursor = lida.cursor;
      }

      if (!aindaVale()) return;
      const conteudo: TaskDoPainel = {
        ...base,
        workspace: idDoWorkspace === null ? null : (workspaces.get(idDoWorkspace) ?? null),
        comentarios: comentarios.slice(0, LIMITE_DE_COMENTARIOS),
        maisComentarios: maisComentarios || comentarios.length > LIMITE_DE_COMENTARIOS,
      };
      const em = agora();
      lembrar(a, { task: { id, conteudo, em } });
      a.task = { ...a.task, carregando: false, conteudo, atualizadoEm: em, erro: null, esperarAte: null };
      publicar(a);
    })()
      .catch((erro: unknown) => {
        registrarErro('contexto', 'contexto.task', erro);
        if (aindaVale()) falhar('inesperada');
      })
      .finally(() => {
        a.buscandoTask = false;
        // Trocou de branch ou de task no meio: a nova já está na tela sem "carregando"; se o painel segue aberto, busca a nova.
        if (!aindaVale() && !encerrado && acompanhados.get(a.projetoId) === a && a.task.id !== null && a.task.conteudo === null && ehAtivo(a.projetoId) && painelAberto(a.projetoId)) buscarTask(a);
      });
  };

  /** Procura a PR da branch pelo `gh` (R-16.7). */
  const buscarPr = (a: Acompanhado): void => {
    if (encerrado || a.buscandoPr || !a.comGit) return;
    const branch = a.branch;
    if (branch === null) {
      a.pr = { ...PR_VAZIA, situacao: 'sem-branch' };
      publicar(a);
      return;
    }
    const raiz = raizDe(a.projetoId);
    if (raiz === null) return;
    const geracao = a.geracao;
    const aindaVale = (): boolean => !encerrado && acompanhados.get(a.projetoId) === a && a.geracao === geracao;
    a.buscandoPr = true;
    a.pr = { ...a.pr, carregando: true };
    publicar(a);
    void (async () => {
      const pastas = pastasDeProjeto();
      const remoto = await deps.remoto.ler(raiz, pastas, branch);
      // A conta do perfil do workspace do projeto (R-17.12), a de agora: o perfil pode ter mudado desde a última busca.
      const pasta = deps.pastaDoGh?.(a.projetoId) ?? null;
      const leitura = await deps.prs.ler({ raiz, pastasDeProjeto: pastas, branch, remoto, pasta });
      if (!aindaVale()) return;
      const em = agora();
      const repositorio = remoto.tipo === 'github' ? { dono: remoto.dono, nome: remoto.nome } : null;
      if (leitura.tipo === 'erro') {
        // O que já se tinha continua na tela, com a faixa (R-16.9).
        a.pr = { ...a.pr, carregando: false, erro: leitura.motivo };
      } else if (leitura.tipo === 'situacao') {
        a.repositorio = repositorio;
        a.pr = { ...PR_VAZIA, situacao: leitura.situacao, atualizadoEm: em };
        lembrar(a, { pr: { situacao: leitura.situacao, conteudo: null, em, repositorio } });
      } else {
        a.repositorio = repositorio;
        a.pr = { situacao: 'ok', numero: leitura.pr.numero, carregando: false, conteudo: leitura.pr, atualizadoEm: em, erro: null };
        lembrar(a, { pr: { situacao: 'ok', conteudo: leitura.pr, em, repositorio } });
      }
      publicar(a);
    })()
      .catch((erro: unknown) => {
        registrarErro('contexto', 'contexto.pr', erro);
        if (!aindaVale()) return;
        a.pr = { ...a.pr, carregando: false, erro: 'inesperada' };
        publicar(a);
      })
      .finally(() => {
        a.buscandoPr = false;
        // A branch trocou durante a busca: a PR da nova ainda não foi procurada.
        if (!aindaVale() && !encerrado && acompanhados.get(a.projetoId) === a) descobrir(a);
      });
  };

  const velho = (em: number | null): boolean => em === null || agora() - em >= intervaloMs;

  /** O que se busca sem ninguém pedir (R-16.5): a PR ainda não procurada desta branch e, com o painel aberto, a task. */
  function descobrir(a: Acompanhado): void {
    if (encerrado || !a.comGit || !ehAtivo(a.projetoId)) return;
    if (a.pr.situacao === null && a.pr.erro === null) buscarPr(a);
    if (painelAberto(a.projetoId) && a.task.id !== null && a.task.conteudo === null && a.task.erro === null) buscarTask(a);
  }

  /** R-16.1: vínculo de branch que não existe mais é limpo. Só quando o projeto tem vínculo guardado. */
  const limparVinculos = (a: Acompanhado): void => {
    const dados = deps.servico.taskDe(a.projetoId);
    const raiz = raizDe(a.projetoId);
    if (!dados || raiz === null || Object.keys(dados.vinculos).length === 0) return;
    void deps.remoto.branches(raiz, pastasDeProjeto()).then(
      (branches) => {
        if (branches === null || encerrado) return;
        // A branch atual conta mesmo sem commit (ainda não aparece entre as referências).
        deps.servico.limparVinculos(a.projetoId, new Set(a.branch === null ? branches : [...branches, a.branch]));
      },
      (erro: unknown) => registrarErro('contexto', 'contexto.vinculos', erro),
    );
  };

  /** O estado git do projeto mudou: a branch, a task do chip e o que a memória tem desta branch valem na hora. */
  const aoGit = (projetoId: string, estado: EstadoDoGit | null): void => {
    if (encerrado) return;
    const existente = acompanhados.get(projetoId);
    if (estado === null) {
      if (!existente) return;
      cancelarRetentativa(existente);
      acompanhados.delete(projetoId);
      emitir(projetoId, null);
      return;
    }
    const comGit = !SEM_REPOSITORIO.has(estado.tipo);
    const nomeDaBranch = comGit ? partesDoGit(estado).nome : null;
    const branch = COM_BRANCH.has(estado.tipo) && branchAceita(nomeDaBranch) ? nomeDaBranch : null;
    if (existente && existente.comGit === comGit && existente.branch === branch && existente.nomeDaBranch === nomeDaBranch) return;

    const a: Acompanhado = existente ?? { projetoId, comGit, branch, nomeDaBranch, geracao: 0, task: TASK_VAZIA, pr: PR_VAZIA, repositorio: null, buscandoTask: false, buscandoPr: false, retentativa: null };
    acompanhados.set(projetoId, a);
    cancelarRetentativa(a);
    a.geracao += 1;
    a.comGit = comGit;
    a.branch = branch;
    a.nomeDaBranch = nomeDaBranch;
    resolverTask(a);
    const guardada = lembrado(a)?.pr;
    a.repositorio = guardada?.repositorio ?? null;
    a.pr = guardada
      ? { situacao: guardada.situacao, numero: guardada.conteudo?.numero ?? null, carregando: false, conteudo: guardada.conteudo, atualizadoEm: guardada.em, erro: null }
      : comGit && branch === null
        ? { ...PR_VAZIA, situacao: 'sem-branch' }
        : PR_VAZIA;
    publicar(a);
    limparVinculos(a);
    // De volta a uma branch já vista: mostra o que tinha e, com o projeto ativo, confere de novo a PR (CA-16.6).
    if (guardada && ehAtivo(projetoId)) buscarPr(a);
    else descobrir(a);
    if (guardada && ehAtivo(projetoId) && painelAberto(projetoId) && a.task.id !== null) buscarTask(a);
  };

  /** A visão dos projetos mudou: o projeto que virou o ativo descobre o que falta; o que saiu da barra é esquecido. */
  const aoProjetos = (visao: VisaoDosProjetos): void => {
    if (encerrado) return;
    const abertos = new Set(visao.projetos.map((p) => p.id));
    for (const k of [...memoria.keys()]) if (!abertos.has(k.slice(0, k.indexOf('\u0000')))) memoria.delete(k);
    if (visao.ativoId === ativoId) return;
    ativoId = visao.ativoId;
    const a = ativoId === null ? undefined : acompanhados.get(ativoId);
    if (a) descobrir(a);
  };

  /** O token foi guardado, trocado, removido ou recusado: toda aba Task acompanha. */
  const aoToken = (): void => {
    if (encerrado) return;
    const cofre = deps.cofre.estado();
    // Outro token pode ser de outra conta: os nomes de workspace guardados não valem mais.
    workspaces = new Map();
    if (!cofre.temToken) for (const [k, v] of memoria) memoria.set(k, v.pr ? { pr: v.pr } : {});
    for (const a of acompanhados.values()) {
      cancelarRetentativa(a);
      if (!cofre.temToken) a.task = { ...a.task, semToken: true, carregando: false, conteudo: null, atualizadoEm: null, erro: null, esperarAte: null };
      else if (cofre.recusado) a.task = { ...a.task, semToken: false, carregando: false, erro: a.task.id === null ? null : 'token-recusado', esperarAte: null };
      else a.task = { ...a.task, semToken: false, erro: null, esperarAte: null };
      publicar(a);
      // "Trocar token" faz o painel voltar a carregar (CA-D.18).
      if (cofre.temToken && !cofre.recusado && ehAtivo(a.projetoId) && painelAberto(a.projetoId)) buscarTask(a);
    }
  };

  /** A volta do intervalo (R-16.5): só o projeto ativo, com a janela visível e o painel aberto. */
  const atualizarOAtivo = (): void => {
    const id = deps.servico.visao().ativoId;
    const a = id === null ? undefined : acompanhados.get(id);
    if (!a || !painelAberto(a.projetoId)) return;
    if (!deps.janelaVisivel()) {
      voltaPerdida = true;
      return;
    }
    // Com o limite do ClickUp em contagem, a nova tentativa já está marcada.
    if (a.task.esperarAte === null) buscarTask(a);
    buscarPr(a);
  };

  const volta = (): void => {
    relogio = null;
    if (encerrado) return;
    try {
      atualizarOAtivo();
    } catch (erro) {
      registrarErro('contexto', 'contexto.volta', erro);
    }
    relogio = setTimeout(volta, intervaloMs);
  };

  const semLancar =
    <A extends unknown[]>(codigo: string, fn: (...args: A) => void) =>
    (...args: A): void => {
      try {
        fn(...args);
      } catch (erro) {
        registrarErro('contexto', codigo, erro);
      }
    };

  return {
    iniciar() {
      if (iniciado || encerrado) return;
      iniciado = true;
      ativoId = deps.servico.visao().ativoId;
      desligar.push(
        deps.git.aoMudar(semLancar('contexto.git', ({ projetoId, estado }) => aoGit(projetoId, estado))),
        deps.servico.aoMudar(semLancar('contexto.projetos', aoProjetos)),
        deps.cofre.aoMudar(semLancar('contexto.token', aoToken)),
      );
      // O que o git já leu antes de o gerente nascer.
      for (const projeto of deps.servico.visao().projetos) semLancar('contexto.git', aoGit)(projeto.id, deps.git.estado(projeto.id));
      relogio = setTimeout(volta, intervaloMs);
    },

    contexto(projetoId) {
      const a = acompanhados.get(projetoId);
      return a ? retrato(a) : null;
    },

    aoMudar(ouvinte) {
      ouvintes.add(ouvinte);
      return () => {
        ouvintes.delete(ouvinte);
      };
    },

    atualizar(projetoId, forcar) {
      const a = acompanhados.get(projetoId);
      if (!a || encerrado) return;
      if (forcar) {
        // Com o limite em contagem os botões estão desabilitados; se o pedido chegar assim mesmo, a contagem continua.
        if (a.task.esperarAte === null || a.task.esperarAte <= agora()) buscarTask(a);
        buscarPr(a);
        return;
      }
      if (a.task.id !== null && (a.task.conteudo === null || velho(a.task.atualizadoEm)) && a.task.esperarAte === null) buscarTask(a);
      if (a.pr.situacao === null || velho(a.pr.atualizadoEm)) buscarPr(a);
    },

    vincular(projetoId, colado) {
      const a = acompanhados.get(projetoId);
      const id = identificadorDoColado(colado);
      if (!a || a.branch === null || id === null) return false;
      if (!deps.servico.vincularTask(projetoId, a.branch, id).ok) return false;
      cancelarRetentativa(a);
      resolverTask(a);
      publicar(a);
      buscarTask(a);
      return true;
    },

    desvincular(projetoId) {
      const a = acompanhados.get(projetoId);
      if (!a || a.branch === null) return;
      if (!deps.servico.vincularTask(projetoId, a.branch, null).ok) return;
      cancelarRetentativa(a);
      resolverTask(a);
      publicar(a);
    },

    definirModelo(projetoId, modelo) {
      if (!deps.servico.definirModeloDaTask(projetoId, modelo).ok) return;
      const a = acompanhados.get(projetoId);
      if (!a) return;
      const antes = a.task.id;
      resolverTask(a);
      if (a.task.id !== antes) cancelarRetentativa(a);
      publicar(a);
      descobrir(a);
    },

    enderecoDe(projetoId, destino) {
      const a = acompanhados.get(projetoId);
      if (!a) return null;
      if (destino === 'clickup') return a.task.id === null ? null : `https://app.clickup.com/t/${a.task.id}`;
      return a.repositorio !== null && a.pr.numero !== null ? `https://github.com/${a.repositorio.dono}/${a.repositorio.nome}/pull/${a.pr.numero}` : null;
    },

    janelaVoltou() {
      if (!voltaPerdida || encerrado) return;
      voltaPerdida = false;
      semLancar('contexto.volta', atualizarOAtivo)();
    },

    encerrar() {
      encerrado = true;
      for (const desfazer of desligar.splice(0)) desfazer();
      if (relogio !== null) clearTimeout(relogio);
      relogio = null;
      for (const a of acompanhados.values()) cancelarRetentativa(a);
      acompanhados.clear();
      memoria.clear();
    },
  };
}
