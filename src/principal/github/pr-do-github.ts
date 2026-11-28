// A PR da branch atual (R-16.1, R-16.4, R-16.7, R-16.12): a mais recente da branch, em qualquer estado, lida pelo `gh`
// instalado e autenticado. Três execuções por leitura: a lista das PRs da branch, a PR escolhida e as conversas de revisão.
// A saída do `gh` é conteúdo não confiável: é JSON lido campo a campo por leitores tolerantes (o que falta não aparece) e
// sai como texto com limite; nenhum endereço da resposta é guardado ("Abrir no GitHub" monta o dele). O caminho de cada
// arquivo alterado passa pela validação e pelo confinamento do projeto antes de virar algo que se possa abrir (R-16.8).
// Nunca rejeita. Os nomes dos campos são os de `gh pr list/view --json` e da API GraphQL como documentados (D-209).
import {
  branchAceita,
  LIMITE_DE_ARQUIVOS,
  LIMITE_DE_ITENS,
  LIMITE_DE_TITULO,
  LIMITE_DO_COMENTARIO,
  type ArquivoDaPr,
  type ComentarioDeRevisao,
  type DecisaoDaRevisao,
  type EstadoDaPr,
  type EstadoDaRevisao,
  type EstadoDaVerificacao,
  type ItemDaConversa,
  type MotivoDaPr,
  type PrDoPainel,
  type SituacaoDaPr,
} from '../../compartilhado/contexto/contrato';
import { validarRelativo } from '../arquivos/confinar';
import { linha, lista, nomeDePessoa, objeto, texto } from '../contexto/task-do-clickup';
import { registrar } from '../log/log';
import type { RemotoDoProjeto } from '../git/remoto';
import type { ExecutorDoGh, ProgramaDoGh, RespostaDoGh } from './executor-do-gh';

export type LeituraDaPr =
  | { tipo: 'situacao'; situacao: Exclude<SituacaoDaPr, 'ok'> }
  | { tipo: 'erro'; motivo: MotivoDaPr }
  | { tipo: 'pr'; pr: PrDoPainel };

export interface PedidoDePr {
  raiz: string;
  pastasDeProjeto: readonly string[];
  branch: string;
  remoto: RemotoDoProjeto;
  /** A pasta do `gh` da conta do perfil do projeto (nula = a pasta padrão do `gh`). */
  pasta: string | null;
}

export interface LeitorDePr {
  ler(pedido: PedidoDePr): Promise<LeituraDaPr>;
}

export interface DependenciasDoLeitorDePr {
  executar: ExecutorDoGh;
  /** O `gh.exe` por caminho absoluto, fora das pastas de projeto; `null` sem `gh` instalado. */
  resolver(pastasDeProjeto: readonly string[]): Promise<ProgramaDoGh | null>;
  /** O arquivo existe dentro do projeto? Passa pelo confinamento (link ou junção para fora conta como fora). */
  situacaoDoArquivo(raiz: string, relativo: string): Promise<'existe' | 'nao-existe' | 'fora-do-projeto'>;
}

/** Instante ISO do GitHub (`2026-11-14T15:30:00Z`) em milissegundos. */
function instanteIso(valor: unknown): number | null {
  if (typeof valor !== 'string' || valor.length > 40) return null;
  const quando = Date.parse(valor);
  return Number.isFinite(quando) ? quando : null;
}

const inteiro = (valor: unknown): number => (typeof valor === 'number' && Number.isFinite(valor) && valor >= 0 ? Math.min(Math.floor(valor), 99_999_999) : 0);

const autorDe = (valor: unknown): string => nomeDePessoa(objeto(valor)?.login);

function estadoDaPr(estado: unknown, rascunho: unknown): EstadoDaPr {
  if (estado === 'MERGED') return 'mesclada';
  if (estado === 'CLOSED') return 'fechada';
  return rascunho === true ? 'rascunho' : 'aberta';
}

const REVISOES: Readonly<Record<string, EstadoDaRevisao>> = { APPROVED: 'aprovou', CHANGES_REQUESTED: 'pediu-mudancas', COMMENTED: 'comentou', DISMISSED: 'dispensada', PENDING: 'pendente' };
const estadoDaRevisao = (valor: unknown): EstadoDaRevisao => (typeof valor === 'string' ? (REVISOES[valor] ?? 'comentou') : 'comentou');

const DECISOES: Readonly<Record<string, DecisaoDaRevisao>> = { APPROVED: 'aprovada', CHANGES_REQUESTED: 'mudancas-pedidas', REVIEW_REQUIRED: 'revisao-pendente' };

/** O estado de uma verificação: `CheckRun` (status e conclusion) ou `StatusContext` (state). */
function estadoDaVerificacao(v: Record<string, unknown>): EstadoDaVerificacao {
  const conclusao = typeof v.conclusion === 'string' ? v.conclusion : '';
  const estado = typeof v.state === 'string' ? v.state : '';
  const andamento = typeof v.status === 'string' ? v.status : '';
  const final = conclusao !== '' ? conclusao : estado;
  if (final === 'SUCCESS') return 'passou';
  if (['FAILURE', 'ERROR', 'TIMED_OUT', 'CANCELLED', 'ACTION_REQUIRED', 'STARTUP_FAILURE'].includes(final)) return 'falhou';
  if (final === 'SKIPPED') return 'pulada';
  if (final === 'NEUTRAL' || final === 'STALE') return 'neutra';
  if (andamento === 'IN_PROGRESS') return 'andamento';
  return 'pendente';
}

/** O relativo dentro do projeto do caminho que o GitHub dá (relativo à raiz do repositório); `null` fora da pasta do projeto. */
function relativoNoProjeto(caminho: string, prefixo: string): string | null {
  if (prefixo !== '' && !caminho.startsWith(prefixo)) return null;
  const validado = validarRelativo(caminho.slice(prefixo.length));
  return validado.ok && validado.valor !== '' ? validado.valor : null;
}

/** Erros do `gh` que são falta de login (código 4, ou a instrução de `gh auth login` na saída de erro). */
export const semLogin = (resposta: Extract<RespostaDoGh, { tipo: 'saiu' }>): boolean => resposta.codigo === 4 || /gh auth login|not logged in|authentication (?:required|failed)|bad credentials/i.test(resposta.erro);
export const semConexao = (erro: string): boolean => /error connecting|dial tcp|no such host|connection refused|network is unreachable|timeout awaiting|i\/o timeout/i.test(erro);

function json(saida: string): unknown {
  try {
    return JSON.parse(saida) as unknown;
  } catch {
    return undefined;
  }
}

export function criarLeitorDePr(deps: DependenciasDoLeitorDePr): LeitorDePr {
  const erro = (motivo: MotivoDaPr): LeituraDaPr => ({ tipo: 'erro', motivo });

  /** O que não é "o gh respondeu com código zero" vira a situação ou o erro correspondente. */
  const falhaDe = (resposta: RespostaDoGh, operacao: string): LeituraDaPr | null => {
    if (resposta.tipo === 'saiu' && resposta.codigo === 0) return null;
    if (resposta.tipo === 'nao-encontrado') return { tipo: 'situacao', situacao: 'sem-gh' };
    if (resposta.tipo === 'tempo-esgotado') return erro('demorou');
    if (resposta.tipo === 'saiu') {
      if (semLogin(resposta)) return { tipo: 'situacao', situacao: 'sem-login' };
      // Só o código de saída vai ao log: a saída de erro do `gh` pode trazer nome de repositório e de branch.
      registrar({ nivel: 'aviso', origem: 'gh', codigo: 'gh.saida_com_erro', dados: { operacao, estado: resposta.codigo } });
      return erro(semConexao(resposta.erro) ? 'sem-conexao' : 'inesperada');
    }
    return erro('inesperada');
  };

  const lerAgora = async ({ raiz, pastasDeProjeto, branch, remoto, pasta }: PedidoDePr): Promise<LeituraDaPr> => {
    if (remoto.tipo === 'sem-remoto') return { tipo: 'situacao', situacao: 'sem-remoto' };
    if (remoto.tipo === 'host-nao-permitido') return { tipo: 'situacao', situacao: 'host-nao-permitido' };
    if (remoto.tipo === 'indisponivel') return erro('inesperada');
    if (!branchAceita(branch)) return { tipo: 'situacao', situacao: 'sem-branch' };
    const gh = await deps.resolver(pastasDeProjeto);
    if (gh === null) return { tipo: 'situacao', situacao: 'sem-gh' };
    const { dono, nome, prefixo } = remoto;
    // O painel é o que a pessoa está olhando: fila interativa, que não espera a atualização nem o download.
    const contexto = { pasta, fila: 'interativa' } as const;

    // 1. As PRs da branch, em qualquer estado: vale a mais recente (R-16.1, CA-D.21).
    const listada = await deps.executar(gh, { operacao: 'listar-prs', dono, nome, branch }, contexto);
    const falhaDaLista = falhaDe(listada, 'listar-prs');
    if (falhaDaLista) return falhaDaLista;
    const prs = json((listada as { saida: string }).saida);
    if (!Array.isArray(prs)) return erro('inesperada');
    const candidatas = prs
      .map(objeto)
      .flatMap((p) => (p && typeof p.number === 'number' && Number.isSafeInteger(p.number) && p.number > 0 && p.headRefName === branch ? [{ numero: p.number, criada: instanteIso(p.createdAt) ?? 0 }] : []))
      .sort((a, b) => b.criada - a.criada || b.numero - a.numero);
    const escolhida = candidatas[0];
    if (!escolhida) return { tipo: 'situacao', situacao: 'sem-pr' };

    // 2. A PR.
    const vista = await deps.executar(gh, { operacao: 'ver-pr', dono, nome, numero: escolhida.numero }, contexto);
    const falhaDaPr = falhaDe(vista, 'ver-pr');
    if (falhaDaPr) return falhaDaPr;
    const p = objeto(json((vista as { saida: string }).saida));
    if (!p || p.number !== escolhida.numero) return erro('inesperada');

    // 3. As conversas de revisão. Falhando, a PR aparece sem elas (o resto já está em mãos).
    const conversas = await deps.executar(gh, { operacao: 'conversas', dono, nome, numero: escolhida.numero }, contexto);
    const comentariosDeRevisao: ComentarioDeRevisao[] = [];
    if (conversas.tipo === 'saiu' && conversas.codigo === 0) {
      const raizDaResposta = objeto(objeto(objeto(objeto(objeto(json(conversas.saida))?.data)?.repository)?.pullRequest)?.reviewThreads);
      for (const item of lista(raizDaResposta?.nodes, 100)) {
        const conversa = objeto(item);
        if (!conversa) continue;
        const arquivo = linha(conversa.path, LIMITE_DE_TITULO);
        const numeroDaLinha = typeof conversa.line === 'number' ? conversa.line : typeof conversa.originalLine === 'number' ? conversa.originalLine : null;
        for (const c of lista(objeto(conversa.comments)?.nodes, 20).map(objeto)) {
          if (!c) continue;
          comentariosDeRevisao.push({
            autor: autorDe(c.author),
            quando: instanteIso(c.createdAt),
            texto: texto(c.body, LIMITE_DO_COMENTARIO),
            arquivo,
            linha: numeroDaLinha !== null && Number.isSafeInteger(numeroDaLinha) && numeroDaLinha > 0 ? numeroDaLinha : null,
            resolvido: conversa.isResolved === true,
          });
        }
      }
    } else {
      registrar({ nivel: 'aviso', origem: 'gh', codigo: 'gh.conversas_falharam', dados: { estado: conversas.tipo === 'saiu' ? conversas.codigo : conversas.tipo } });
    }

    // Arquivos alterados: o caminho só vira algo que abre depois de validado e confinado ao projeto.
    const arquivos: ArquivoDaPr[] = [];
    for (const item of lista(p.files, LIMITE_DE_ARQUIVOS)) {
      const a = objeto(item);
      const caminho = linha(a?.path, LIMITE_DE_TITULO);
      if (!a || caminho === '') continue;
      const relativo = relativoNoProjeto(caminho, prefixo);
      const situacao = relativo === null ? 'fora-do-projeto' : await deps.situacaoDoArquivo(raiz, relativo);
      arquivos.push({ caminho, adicoes: inteiro(a.additions), remocoes: inteiro(a.deletions), relativo: situacao === 'existe' ? relativo : null, motivo: situacao === 'existe' ? null : situacao });
    }

    // Revisores: quem já revisou (o último estado de cada um) e quem ainda foi só pedido.
    const revisores = new Map<string, EstadoDaRevisao>();
    for (const r of lista(p.latestReviews).map(objeto)) {
      const quem = autorDe(r?.author);
      if (quem !== '') revisores.set(quem, estadoDaRevisao(r?.state));
    }
    for (const r of lista(p.reviewRequests).map(objeto)) {
      const quem = nomeDePessoa(r?.login ?? r?.name ?? r?.slug);
      if (quem !== '' && !revisores.has(quem)) revisores.set(quem, 'pendente');
    }

    // Conversa geral: comentários e resumos de revisão com texto, em ordem de tempo (R-16.12).
    const conversa: ItemDaConversa[] = [
      ...lista(p.comments)
        .map(objeto)
        .flatMap((c): ItemDaConversa[] => (c ? [{ tipo: 'comentario', autor: autorDe(c.author), quando: instanteIso(c.createdAt), texto: texto(c.body, LIMITE_DO_COMENTARIO), estado: null }] : [])),
      ...lista(p.reviews)
        .map(objeto)
        .flatMap((r): ItemDaConversa[] => {
          const corpo = texto(r?.body, LIMITE_DO_COMENTARIO);
          const estado = estadoDaRevisao(r?.state);
          // Revisão sem texto que só comentou não tem o que mostrar aqui (os comentários dela estão nas conversas).
          if (!r || (corpo.trim() === '' && estado === 'comentou')) return [];
          return [{ tipo: 'revisao', autor: autorDe(r.author), quando: instanteIso(r.submittedAt), texto: corpo, estado }];
        }),
    ]
      .sort((a, b) => (a.quando ?? 0) - (b.quando ?? 0))
      .slice(-LIMITE_DE_ITENS);

    const decisao = typeof p.reviewDecision === 'string' ? (DECISOES[p.reviewDecision] ?? null) : null;
    return {
      tipo: 'pr',
      pr: {
        numero: escolhida.numero,
        titulo: linha(p.title, LIMITE_DE_TITULO),
        estado: estadoDaPr(p.state, p.isDraft),
        base: linha(p.baseRefName),
        cabeca: linha(p.headRefName),
        autor: autorDe(p.author),
        decisao,
        revisores: [...revisores].map(([nomeDoRevisor, estado]) => ({ nome: nomeDoRevisor, estado })),
        verificacoes: lista(p.statusCheckRollup)
          .map(objeto)
          .flatMap((v) => {
            const nomeDaVerificacao = linha(v?.name ?? v?.context);
            return v && nomeDaVerificacao !== '' ? [{ nome: nomeDaVerificacao, estado: estadoDaVerificacao(v) }] : [];
          }),
        totalDeArquivos: Math.max(inteiro(p.changedFiles), arquivos.length),
        adicoes: inteiro(p.additions),
        remocoes: inteiro(p.deletions),
        arquivos,
        conversa,
        comentariosDeRevisao: comentariosDeRevisao.slice(0, LIMITE_DE_ITENS * 5),
      },
    };
  };

  return {
    async ler(pedido) {
      try {
        return await lerAgora(pedido);
      } catch (falha) {
        registrar({ nivel: 'erro', origem: 'gh', codigo: 'gh.leitura', dados: { estado: falha instanceof Error ? falha.name : 'desconhecido' } });
        return erro('inesperada');
      }
    },
  };
}
