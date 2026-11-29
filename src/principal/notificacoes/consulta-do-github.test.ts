import { describe, expect, it } from 'vitest';
import { PRIORIDADE_DOS_EVENTOS } from '../../compartilhado/notificacoes';
import type { RespostaDoGh } from '../github/executor-do-gh';
import { classificarConsulta, eventosDaConta, lerRespostaHttp, type EventoDoGithub } from './consulta-do-github';

const DATA = 'Sat, 28 Nov 2026 12:00:00 GMT';
const DATA_MS = Date.parse('2026-11-28T12:00:00Z');
const AGORA = 1_000_000;

function http(status: string, cabecalhos: string[], corpo: string, quebra = '\r\n'): string {
  return [`HTTP/2.0 ${status}`, ...cabecalhos, '', corpo].join(quebra);
}
const saiu = (saida: string, codigo = 0, erro = ''): RespostaDoGh => ({ tipo: 'saiu', codigo, saida, erro });

describe('lerRespostaHttp', () => {
  it('lerRespostaHttp com CRLF, LF, cabeçalho de 70 KiB e sem linha vazia', () => {
    const crlf = lerRespostaHttp(http('200 OK', [`Date: ${DATA}`, 'X-RateLimit-Remaining: 4999'], '{"a":1}'));
    expect(crlf?.status).toBe(200);
    expect(crlf?.cabecalhos.get('date')).toBe(DATA);
    expect(crlf?.cabecalhos.get('x-ratelimit-remaining')).toBe('4999');
    expect(crlf?.corpo).toBe('{"a":1}');

    const lf = lerRespostaHttp(http('404 Not Found', ['Date: x', 'Content-Type: application/json'], '{"message":"Not Found"}\n', '\n'));
    expect(lf?.status).toBe(404);
    expect(lf?.cabecalhos.get('content-type')).toBe('application/json');
    expect(lf?.corpo).toBe('{"message":"Not Found"}\n');

    expect(lerRespostaHttp(http('200 OK', [`Date: ${DATA}`, `X-Enorme: ${'a'.repeat(70 * 1024)}`], '{}'))).toBeNull();
    expect(lerRespostaHttp(['HTTP/2.0 200 OK', `Date: ${DATA}`, 'X-Um: 1'].join('\r\n'))).toBeNull();
    expect(lerRespostaHttp('{"data":{}}')).toBeNull();
    expect(lerRespostaHttp('')).toBeNull();
  });
});

describe('classificarConsulta', () => {
  it('CA-18.9: classificarConsulta: cada ramo, com retry-after: 120 dando limite de 120 s', () => {
    expect(classificarConsulta({ tipo: 'nao-encontrado' }, AGORA)).toEqual({ tipo: 'sem-gh' });
    expect(classificarConsulta({ tipo: 'tempo-esgotado' }, AGORA)).toEqual({ tipo: 'sem-rede' });
    expect(classificarConsulta({ tipo: 'falhou' }, AGORA)).toEqual({ tipo: 'sem-rede' });
    expect(classificarConsulta(saiu(http('200 OK', [`Date: ${DATA}`], '{"data":{"viewer":{"login":"eu"}}}')), AGORA)).toEqual({ tipo: 'ok', data: DATA_MS, corpo: { data: { viewer: { login: 'eu' } } } });
    expect(classificarConsulta(saiu(http('401 Unauthorized', [`Date: ${DATA}`], '{}'), 1, 'gh: Bad credentials (HTTP 401)'), AGORA)).toEqual({ tipo: 'sem-login' });
    expect(classificarConsulta(saiu(http('403 Forbidden', [`Date: ${DATA}`, 'Retry-After: 120'], '{}'), 1), AGORA)).toEqual({ tipo: 'limite', ate: AGORA + 120_000 });
    expect(classificarConsulta(saiu(http('429 Too Many Requests', [`Date: ${DATA}`, 'retry-after: 30'], '{}'), 1), AGORA)).toEqual({ tipo: 'limite', ate: AGORA + 30_000 });
    expect(classificarConsulta(saiu(http('403 Forbidden', [`Date: ${DATA}`, 'X-RateLimit-Remaining: 0', 'X-RateLimit-Reset: 1800000000'], '{}'), 1), AGORA)).toEqual({ tipo: 'limite', ate: 1_800_000_000_000 });
    expect(classificarConsulta(saiu(http('403 Forbidden', [`Date: ${DATA}`, 'X-RateLimit-Remaining: 12'], '{}'), 1), AGORA)).toEqual({ tipo: 'sem-acesso' });
    expect(classificarConsulta(saiu(http('500 Internal Server Error', [`Date: ${DATA}`], '{}'), 1), AGORA)).toEqual({ tipo: 'inesperada' });
    expect(classificarConsulta(saiu(http('200 OK', [`Date: ${DATA}`], 'não é json')), AGORA)).toEqual({ tipo: 'inesperada' });
    // Sem cabeçalho HTTP: as regras do leitor de PR.
    expect(classificarConsulta(saiu('', 4, ''), AGORA)).toEqual({ tipo: 'sem-login' });
    expect(classificarConsulta(saiu('', 1, 'To get started with GitHub CLI, please run:  gh auth login'), AGORA)).toEqual({ tipo: 'sem-login' });
    expect(classificarConsulta(saiu('', 1, 'error connecting to api.github.com'), AGORA)).toEqual({ tipo: 'sem-rede' });
    expect(classificarConsulta(saiu('', 1, 'algo estranho'), AGORA)).toEqual({ tipo: 'inesperada' });
  });

  it('200 com x-ratelimit-remaining: 0 sem data é limite até o reset; com data continua ok', () => {
    const cabecalhos = [`Date: ${DATA}`, 'X-RateLimit-Remaining: 0', 'X-RateLimit-Reset: 1800000000'];
    const limitado = '{"data":null,"errors":[{"type":"RATE_LIMITED","message":"API rate limit exceeded"}]}';
    expect(classificarConsulta(saiu(http('200 OK', cabecalhos, limitado)), AGORA)).toEqual({ tipo: 'limite', ate: 1_800_000_000_000 });
    expect(classificarConsulta(saiu(http('200 OK', cabecalhos, '{"errors":[{"type":"RATE_LIMITED"}]}')), AGORA)).toEqual({ tipo: 'limite', ate: 1_800_000_000_000 });
    expect(classificarConsulta(saiu(http('200 OK', [`Date: ${DATA}`, 'X-RateLimit-Remaining: 0', 'X-RateLimit-Reset: logo'], limitado)), AGORA)).toEqual({ tipo: 'inesperada' });
    expect(classificarConsulta(saiu(http('200 OK', [`Date: ${DATA}`, 'X-RateLimit-Remaining: 0'], limitado)), AGORA)).toEqual({ tipo: 'inesperada' });
    const comDados = '{"data":{"viewer":{"login":"eu"}}}';
    expect(classificarConsulta(saiu(http('200 OK', cabecalhos, comDados)), AGORA)).toEqual({ tipo: 'ok', data: DATA_MS, corpo: { data: { viewer: { login: 'eu' } } } });
  });

  it('Date ausente ou inválido é inesperada', () => {
    const corpo = '{"data":{"viewer":{"login":"eu"}}}';
    expect(classificarConsulta(saiu(http('200 OK', ['Content-Type: application/json'], corpo)), AGORA)).toEqual({ tipo: 'inesperada' });
    for (const data of ['ontem', '', 'Sat, 99 Nov 2026 12:00:00 GMT', '2026-11-28T12:00:00Z']) {
      expect(classificarConsulta(saiu(http('200 OK', [`Date: ${data}`], corpo)), AGORA), data).toEqual({ tipo: 'inesperada' });
    }
  });
});

// ——— eventosDaConta ———

const EU = 'Eu-Mesma';
const repo = (dono = 'dona', nome = 'repo') => ({ name: nome, owner: { login: dono } });
const SHA = 'a'.repeat(40);

function corpo(buscas: { pedidos?: unknown[]; minhas?: unknown[]; revisadas?: unknown[]; fechadas?: unknown[] }, login: unknown = EU): unknown {
  return {
    data: {
      viewer: { login },
      pedidos: { nodes: buscas.pedidos ?? [] },
      minhas: { nodes: buscas.minhas ?? [] },
      revisadas: { nodes: buscas.revisadas ?? [] },
      fechadas: { nodes: buscas.fechadas ?? [] },
    },
  };
}
const resumo = (eventos: readonly EventoDoGithub[]) => eventos.map((e) => `${e.tipo}:${e.dono}/${e.nome}#${e.pr}:${e.id}`).sort();

describe('eventosDaConta', () => {
  it('a ordem de prioridade é a da decisão 8', () => {
    expect(PRIORIDADE_DOS_EVENTOS).toEqual(['pedido-de-review', 'mudancas-pedidas', 'verificacao-falhou', 'resposta', 'aprovacao', 'comentario', 'verificacao-passou', 'mesclada', 'fechada']);
  });

  it('eventosDaConta: aprovação, mudanças, comentário e resposta de outros; review e resposta da própria conta não contam; CA-18.23: resposta de outra pessoa num thread meu de PR alheia conta e a minha não', () => {
    const minha = {
      id: 'PR_1',
      number: 1,
      repository: repo(),
      headRefName: 'feat/x',
      reviews: {
        nodes: [
          { id: 'R_ap', state: 'APPROVED', submittedAt: '2026-11-28T10:00:00Z', author: { login: 'outra' } },
          { id: 'R_mu', state: 'CHANGES_REQUESTED', submittedAt: '2026-11-28T10:01:00Z', author: { login: 'outra' } },
          { id: 'R_co', state: 'COMMENTED', submittedAt: '2026-11-28T10:02:00Z', author: { login: 'outra' } },
          { id: 'R_pe', state: 'PENDING', submittedAt: null, author: { login: 'outra' } },
          { id: 'R_di', state: 'DISMISSED', submittedAt: '2026-11-28T10:03:00Z', author: { login: 'outra' } },
          { id: 'R_eu', state: 'COMMENTED', submittedAt: '2026-11-28T10:04:00Z', author: { login: 'eu-mesma' } },
        ],
      },
      reviewThreads: {
        nodes: [
          {
            comments: {
              nodes: [
                { id: 'C_antes', createdAt: '2026-11-28T09:00:00Z', author: { login: 'outra' } },
                { id: 'C_meu', createdAt: '2026-11-28T09:01:00Z', author: { login: EU } },
                { id: 'C_resp', createdAt: '2026-11-28T09:02:00Z', author: { login: 'outra' } },
                { id: 'C_meu2', createdAt: '2026-11-28T09:03:00Z', author: { login: EU } },
              ],
            },
          },
          // Thread em que a conta não comentou: nada.
          { comments: { nodes: [{ id: 'C_solto', createdAt: '2026-11-28T09:04:00Z', author: { login: 'outra' } }] } },
        ],
      },
      commits: { nodes: [{ commit: { oid: SHA, statusCheckRollup: { state: 'FAILURE' } } }] },
    };
    const alheia = {
      id: 'PR_2',
      number: 2,
      repository: repo('outro-dono', 'lib'),
      headRefName: 'fix/y',
      reviewThreads: {
        nodes: [
          {
            comments: {
              nodes: [
                { id: 'C_a1', createdAt: '2026-11-28T08:00:00Z', author: { login: EU } },
                { id: 'C_a2', createdAt: '2026-11-28T08:01:00Z', author: { login: 'autora' } },
              ],
            },
          },
        ],
      },
    };
    const passou = { id: 'PR_3', number: 3, repository: repo(), commits: { nodes: [{ commit: { oid: 'b'.repeat(40), statusCheckRollup: { state: 'SUCCESS' } } }] } };
    const pendente = { id: 'PR_4', number: 4, repository: repo(), commits: { nodes: [{ commit: { oid: 'c'.repeat(40), statusCheckRollup: { state: 'PENDING' } } }] } };
    const r = eventosDaConta(corpo({ minhas: [minha, passou, pendente], revisadas: [alheia] }), []);
    expect(r?.login).toBe(EU);
    expect(resumo(r?.eventos ?? [])).toEqual(
      [
        'aprovacao:dona/repo#1:R_ap',
        'mudancas-pedidas:dona/repo#1:R_mu',
        'comentario:dona/repo#1:R_co',
        'resposta:dona/repo#1:C_resp',
        `verificacao-falhou:dona/repo#1:${SHA}_FAILURE`,
        `verificacao-passou:dona/repo#3:${'b'.repeat(40)}_SUCCESS`,
        'resposta:outro-dono/lib#2:C_a2',
      ].sort(),
    );
    const evento = (id: string) => r?.eventos.find((e) => e.id === id);
    expect(evento('R_ap')?.quando).toBe(Date.parse('2026-11-28T10:00:00Z'));
    expect(evento('C_a2')?.quando).toBe(Date.parse('2026-11-28T08:01:00Z'));
    expect(evento(`${SHA}_FAILURE`)?.quando).toBeNull();
    expect(r?.branches.get('dona/repo#1')).toBe('feat/x');
    expect(r?.branches.get('outro-dono/lib#2')).toBe('fix/y');
  });

  it('pedido de review pelo último evento para a conta ou para um time; pedido a outra pessoa não conta', () => {
    const pedido = (id: string, quando: string, requestedReviewer: unknown) => ({ id, createdAt: quando, requestedReviewer });
    const r = eventosDaConta(
      corpo({
        pedidos: [
          {
            id: 'PR_p1',
            number: 1,
            repository: repo(),
            timelineItems: {
              nodes: [
                pedido('RR_eu', '2026-11-27T10:00:00Z', { login: 'eu-mesma' }),
                pedido('RR_time', '2026-11-28T10:00:00Z', { __typename: 'Team' }),
                pedido('RR_colega', '2026-11-28T12:00:00Z', { login: 'COLEGA_CANARIO' }),
                pedido('RR_bot', '2026-11-28T13:00:00Z', {}),
                pedido('RR_nulo', '2026-11-28T14:00:00Z', null),
              ],
            },
          },
          { id: 'PR_p2', number: 2, repository: repo(), timelineItems: { nodes: [pedido('RR_meu', '2026-11-28T10:00:00Z', { login: EU }), pedido('RR_outro', '2026-11-28T11:00:00Z', { login: 'colega' })] } },
          { id: 'PR_p3', number: 3, repository: repo(), timelineItems: { nodes: [pedido('RR_so_outro', '2026-11-28T11:00:00Z', { login: 'colega' })] } },
        ],
      }),
      [],
    );
    expect(resumo(r?.eventos ?? [])).toEqual(['pedido-de-review:dona/repo#1:RR_time', 'pedido-de-review:dona/repo#2:RR_meu', 'pedido-de-review:dona/repo#3:PR_p3_pedido']);
    expect(JSON.stringify(r?.eventos)).not.toContain('COLEGA_CANARIO');
  });

  it('ids compostos usam _ e passam de 100 caracteres saem', () => {
    const longo = 'P'.repeat(95);
    const r = eventosDaConta(
      corpo({
        pedidos: [{ id: longo, number: 1, repository: repo(), timelineItems: { nodes: [] } }],
        fechadas: [
          { id: longo, number: 2, repository: repo(), state: 'MERGED', mergedAt: '2026-11-28T11:00:00Z' },
          { id: 'P'.repeat(92), number: 3, repository: repo(), state: 'CLOSED', closedAt: '2026-11-28T11:00:00Z' },
        ],
      }),
      [],
    );
    expect(r?.eventos.map((e) => e.id)).toEqual([`${'P'.repeat(92)}_fechada`]);
    for (const evento of r?.eventos ?? []) expect(evento.id).toMatch(/^[A-Za-z0-9_=-]{1,100}$/);
  });

  it('pedido de review pelo último evento, sem ele pela PR; mesclada e fechada pelas datas', () => {
    const r = eventosDaConta(
      corpo({
        pedidos: [
          {
            id: 'PR_p1',
            number: 5,
            repository: repo(),
            timelineItems: {
              nodes: [
                { id: 'RR_1', createdAt: '2026-11-27T10:00:00Z', requestedReviewer: { login: EU } },
                { id: 'RR_2', createdAt: '2026-11-28T10:00:00Z', requestedReviewer: { login: EU } },
              ],
            },
          },
          { id: 'PR_p2', number: 6, repository: repo(), timelineItems: { nodes: [] } },
        ],
        fechadas: [
          { id: 'PR_m', number: 7, repository: repo(), state: 'MERGED', mergedAt: '2026-11-28T11:00:00Z', closedAt: '2026-11-28T11:00:00Z' },
          { id: 'PR_f', number: 8, repository: repo(), state: 'CLOSED', mergedAt: null, closedAt: '2026-11-28T11:30:00Z' },
          { id: 'PR_x', number: 9, repository: repo(), state: 'CLOSED', mergedAt: null, closedAt: 'ontem' },
        ],
      }),
      [],
    );
    expect(r?.eventos).toEqual(
      expect.arrayContaining([
        { tipo: 'pedido-de-review', dono: 'dona', nome: 'repo', pr: 5, id: 'RR_2', quando: Date.parse('2026-11-28T10:00:00Z') },
        { tipo: 'pedido-de-review', dono: 'dona', nome: 'repo', pr: 6, id: 'PR_p2_pedido', quando: null },
        { tipo: 'mesclada', dono: 'dona', nome: 'repo', pr: 7, id: 'PR_m_mesclada', quando: Date.parse('2026-11-28T11:00:00Z') },
        { tipo: 'fechada', dono: 'dona', nome: 'repo', pr: 8, id: 'PR_f_fechada', quando: Date.parse('2026-11-28T11:30:00Z') },
      ]),
    );
    expect(r?.eventos).toHaveLength(4);
  });

  it('owners filtram sem diferenciar caixa e lista vazia não filtra; pedido de review de fora dos owners conta', () => {
    const fechada = (id: string, dono: string, n: number) => ({ id, number: n, repository: repo(dono), state: 'MERGED', mergedAt: '2026-11-28T11:00:00Z' });
    const buscas = {
      pedidos: [{ id: 'PR_fora', number: 1, repository: repo('Estranho'), timelineItems: { nodes: [] } }],
      fechadas: [fechada('PR_a', 'Savant-Digital', 2), fechada('PR_b', 'outro', 3)],
      revisadas: [{ id: 'PR_c', number: 4, repository: repo('outro'), headRefName: 'b', reviewThreads: { nodes: [{ comments: { nodes: [{ id: 'C1', createdAt: '2026-11-28T08:00:00Z', author: { login: EU } }, { id: 'C2', createdAt: '2026-11-28T08:01:00Z', author: { login: 'x' } }] } }] } }],
    };
    const filtrado = eventosDaConta(corpo(buscas), ['savant-digital']);
    expect(resumo(filtrado?.eventos ?? [])).toEqual(['mesclada:Savant-Digital/repo#2:PR_a_mesclada', 'pedido-de-review:Estranho/repo#1:PR_fora_pedido']);
    expect(filtrado?.branches.has('outro/repo#4')).toBe(false);
    const semFiltro = eventosDaConta(corpo(buscas), []);
    expect(semFiltro?.eventos).toHaveLength(4);
  });

  it('CA-18.7: canários em title, body, author.name e no login do revisor não aparecem em nada que eventosDaConta devolve', () => {
    const r = eventosDaConta(
      corpo({
        minhas: [
          {
            id: 'PR_1',
            number: 1,
            title: 'CANARIO_TITULO',
            body: 'CANARIO_CORPO',
            repository: repo(),
            headRefName: 'feat/x',
            author: { login: EU, name: 'CANARIO_NOME' },
            reviews: { nodes: [{ id: 'R1', state: 'APPROVED', submittedAt: '2026-11-28T10:00:00Z', body: 'CANARIO_CORPO', author: { login: 'CANARIO_LOGIN', name: 'CANARIO_NOME' } }] },
            reviewThreads: {
              nodes: [
                {
                  comments: {
                    nodes: [
                      { id: 'C1', createdAt: '2026-11-28T09:00:00Z', body: 'CANARIO_CORPO', author: { login: EU } },
                      { id: 'C2', createdAt: '2026-11-28T09:01:00Z', body: 'CANARIO_CORPO', author: { login: 'CANARIO_LOGIN', name: 'CANARIO_NOME' } },
                    ],
                  },
                },
              ],
            },
          },
        ],
      }),
      [],
    );
    expect(r?.eventos).toHaveLength(2);
    const texto = JSON.stringify({ ...r, branches: [...(r?.branches ?? new Map<string, string>())] });
    for (const canario of ['CANARIO_TITULO', 'CANARIO_CORPO', 'CANARIO_NOME', 'CANARIO_LOGIN']) expect(texto).not.toContain(canario);
  });

  it('nó com dono com barra, número negativo ou id de 200 caracteres sai sem levar os outros', () => {
    const bom = { id: 'PR_bom', number: 1, repository: repo(), state: 'CLOSED', closedAt: '2026-11-28T11:00:00Z' };
    const r = eventosDaConta(
      corpo({
        fechadas: [
          { ...bom, id: 'PR_barra', repository: repo('dono/mal') },
          { ...bom, id: 'PR_neg', number: -3 },
          { ...bom, id: 'x'.repeat(200) },
          null,
          'lixo',
          bom,
        ],
        minhas: [
          {
            id: 'PR_r',
            number: 2,
            repository: repo(),
            reviews: { nodes: [{ id: 'y'.repeat(200), state: 'APPROVED', submittedAt: '2026-11-28T10:00:00Z', author: { login: 'o' } }, { id: 'R_ok', state: 'APPROVED', submittedAt: '2026-11-28T10:00:00Z', author: { login: 'o' } }] },
            headRefName: '-opcao',
          },
        ],
      }),
      [],
    );
    expect(resumo(r?.eventos ?? [])).toEqual(['aprovacao:dona/repo#2:R_ok', 'fechada:dona/repo#1:PR_bom_fechada']);
    expect(r?.branches.size).toBe(0);
  });

  it('viewer.login inválido ou corpo sem data devolve null', () => {
    expect(eventosDaConta(corpo({}, 'com espaço'), [])).toBeNull();
    expect(eventosDaConta(corpo({}, null), [])).toBeNull();
    expect(eventosDaConta({ errors: [] }, [])).toBeNull();
    expect(eventosDaConta(null, [])).toBeNull();
    expect(eventosDaConta(corpo({}), [])).toEqual({ login: EU, eventos: [], branches: new Map() });
  });
});
