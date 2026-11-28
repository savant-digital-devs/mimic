// O painel de PR com a conta do perfil (F-17, R-17.12): o gerente de contexto, o leitor de PR e o executor do `gh` de verdade,
// com o substituto do `gh` no lugar do programa e o leitor de perfis lendo o `perfis.conf` de uma pasta pessoal temporária. A
// conta de cada projeto sai da mesma ligação do `index.ts` (`contaDoProjeto`): o workspace do projeto diz o perfil e o perfil
// diz a pasta do `gh`. O ambiente do Mimic traz `GH_TOKEN` e um `GH_CONFIG_DIR` (o do perfil recusado), que não passam.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ContextoDoProjeto } from '../../../src/compartilhado/contexto/contrato';
import type { VisaoDosProjetos } from '../../../src/compartilhado/projetos/visao';
import { criarGerenteDeContexto, type DependenciasDoGerenteDeContexto, type GerenteDeContexto } from '../../../src/principal/contexto/gerente-de-contexto';
import { criarExecutorDoGh } from '../../../src/principal/github/executor-do-gh';
import { criarLeitorDePr } from '../../../src/principal/github/pr-do-github';
import { contaDoProjeto } from '../../../src/principal/identidade/conta-do-perfil';
import { criarPastaDoMimic, inspecionarPastaDoGh, lerArquivoDePerfis } from '../../../src/principal/identidade/disco-de-perfis';
import { ServicoDePerfis } from '../../../src/principal/identidade/perfis';
import { criarPastaPessoal, pastaDoGh, type PastaPessoal } from '../../apoio/pasta-pessoal';
import { pastaTemporaria } from '../../apoio/temporaria';

const SUBSTITUTO = resolve('testes', 'programas', 'gh-substituto.mjs');
const area = pastaTemporaria('mimic-painel-do-gh-');
const pastaDeDados = join(area, 'dados');
mkdirSync(pastaDeDados);

const PERFIS = [
  '[perfil "a"]',
  'email = a@exemplo.com',
  'ghuser = ana',
  'ghdir = ~/.config/gh-a',
  '[perfil "b"]',
  'email = b@exemplo.com',
  'ghuser = bia',
  'ghdir = ~/.config/gh-b',
  '[perfil "recusado"]',
  'email = r@exemplo.com',
  'ghuser = intrusa',
  'ghdir = ~/projetos/p-rec/gh',
  '',
].join('\n');

let pessoal: PastaPessoal;
let gerente: GerenteDeContexto | undefined;
const pastaDoProjeto = (id: string): string => join(pessoal.raiz, 'projetos', id);
const recusada = (): string => join(pastaDoProjeto('p-rec'), 'gh');
const chave = (caminho: string | null): string | null => (caminho === null ? null : caminho.replace(/[\\/]+$/, '').toLowerCase());

beforeAll(async () => {
  const pr = { number: 7, title: 'PR de teste', state: 'OPEN', isDraft: false, headRefName: 'feat/conta', url: 'https://github.com/dono/repo/pull/7', updatedAt: '2026-11-20T10:00:00Z' };
  pessoal = await criarPastaPessoal({
    perfis: PERFIS,
    contasGh: { a: { login: 'ana', logado: true }, b: { login: 'bia', logado: true } },
  });
  // As contas a e b enxergam a PR da branch; a pasta recusada tem uma conta logada que nenhum `gh` pode usar.
  for (const conta of ['a', 'b']) writeFileSync(join(pastaDoGh(pessoal.raiz, conta), 'substituto.json'), `${JSON.stringify({ login: conta === 'a' ? 'ana' : 'bia', logado: true, prs: { 'dono/repo': [pr] }, pr: { 'dono/repo#7': pr } })}\n`);
  for (const id of ['p-a', 'p-b', 'p-rec']) mkdirSync(pastaDoProjeto(id), { recursive: true });
  mkdirSync(recusada());
  writeFileSync(join(recusada(), 'substituto.json'), `${JSON.stringify({ login: 'intrusa', logado: true, prs: { 'dono/repo': [pr] }, pr: { 'dono/repo#7': pr } })}\n`);
});

afterAll(() => {
  gerente?.encerrar();
  rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  if (pessoal) rmSync(pessoal.raiz, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
});

type Chamada = { argv: string[]; GH_CONFIG_DIR: string | null };
const registro = (): Chamada[] => {
  const arquivo = join(pessoal.raiz, 'gh-registro.jsonl');
  if (!existsSync(arquivo)) return [];
  return readFileSync(arquivo, 'utf8')
    .split('\n')
    .filter((linha) => linha.trim() !== '')
    .map((linha) => JSON.parse(linha) as Chamada);
};

async function esperarPr(projetoId: string): Promise<ContextoDoProjeto['pr']> {
  const limite = Date.now() + 30_000;
  for (;;) {
    const pr = gerente?.contexto(projetoId)?.pr;
    if (pr && !pr.carregando && (pr.situacao !== null || pr.erro !== null)) return pr;
    if (Date.now() >= limite) throw new Error(`a PR de ${projetoId} não chegou`);
    await new Promise((r) => setTimeout(r, 50));
  }
}

describe('CA-17.6 (painel de PR)', () => {
  it('CA-17.6: o painel de PR chega ao gh com a pasta do perfil do projeto; CA-17.7: nenhum gh roda com o ghdir recusado', async () => {
    const ids = ['p-a', 'p-b', 'p-rec'];
    const workspaceDe: Record<string, string> = { 'p-a': 'w-a', 'p-b': 'w-b', 'p-rec': 'w-rec' };
    const ouvintes = new Set<(v: VisaoDosProjetos) => void>();
    let ativoId = 'p-a';
    const visao = (): VisaoDosProjetos =>
      ({
        ativoId,
        workspaceAtivoId: workspaceDe[ativoId]!,
        projetos: ids.map((id) => ({ id, pastaId: `${id}-pasta`, workspaceId: workspaceDe[id]!, interface: { painelAberto: false } })),
        workspaces: [
          { id: 'w-a', perfil: 'a' },
          { id: 'w-b', perfil: 'b' },
          { id: 'w-rec', perfil: 'recusado' },
        ],
      }) as unknown as VisaoDosProjetos;
    const perfis = new ServicoDePerfis({
      caminho: pessoal.env.MIMIC_TESTE_PERFIS!,
      lerArquivo: lerArquivoDePerfis,
      observar: () => () => undefined,
      inspecionarPasta: inspecionarPastaDoGh,
      criarPasta: criarPastaDoMimic,
      registrar: () => undefined,
      pastaDeDados,
      pastaDoUsuario: pessoal.raiz,
      pastasDeProjeto: () => ids.map(pastaDoProjeto),
    });
    expect(perfis.lista().map((p) => p.nome)).toEqual(['a', 'b']);
    const executar = criarExecutorDoGh({
      ambiente: () => ({ ...process.env, ...pessoal.env, GH_TOKEN: 'gho_herdado_do_mimic', GITHUB_TOKEN: 'ghp_herdado', GH_CONFIG_DIR: recusada() }),
    });
    const servico = {
      visao,
      aoMudar: (fn: (v: VisaoDosProjetos) => void) => {
        ouvintes.add(fn);
        return () => ouvintes.delete(fn);
      },
      raizDe: (projetoId: string) => pastaDoProjeto(projetoId),
      taskDe: () => undefined,
      definirModeloDaTask: () => undefined,
      vincularTask: () => undefined,
      limparVinculos: () => undefined,
    } as unknown as DependenciasDoGerenteDeContexto['servico'];
    gerente = criarGerenteDeContexto({
      servico,
      git: { estado: () => ({ tipo: 'branch', nome: 'feat/conta', aEnviar: 0, aPuxar: 0 }), aoMudar: () => () => undefined },
      cofre: { estado: () => ({ temToken: false, conta: null, recusado: false }), token: () => null, marcarRecusado: () => undefined, aoMudar: () => () => undefined },
      clickup: { pedir: () => new Promise(() => undefined), esperandoAte: () => null },
      remoto: { ler: () => Promise.resolve({ tipo: 'github', dono: 'dono', nome: 'repo', prefixo: '' }), branches: () => Promise.resolve(null) },
      prs: criarLeitorDePr({
        executar,
        resolver: () => Promise.resolve({ arquivo: process.execPath, prefixo: [SUBSTITUTO], env: { MIMIC_TESTE_GH_REGISTRO: join(pessoal.raiz, 'gh-registro.jsonl') } }),
        situacaoDoArquivo: () => Promise.resolve('existe'),
      }),
      pastaDoGh: (projetoId) => contaDoProjeto(perfis, visao(), projetoId).pasta,
      janelaVisivel: () => true,
      intervaloMs: 3_600_000,
    });
    gerente.iniciar();

    const deA = await esperarPr('p-a');
    expect(deA).toMatchObject({ situacao: 'ok', numero: 7 });
    ativoId = 'p-b';
    for (const fn of ouvintes) fn(visao());
    expect(await esperarPr('p-b')).toMatchObject({ situacao: 'ok', numero: 7 });
    ativoId = 'p-rec';
    for (const fn of ouvintes) fn(visao());
    // Perfil inválido: a pasta vazia do Mimic, e o `gh` responde "sem login" (falha fechada).
    expect(await esperarPr('p-rec')).toMatchObject({ situacao: 'sem-login' });

    const listas = registro().filter((c) => c.argv[0] === 'pr' && c.argv[1] === 'list');
    expect(listas.map((c) => chave(c.GH_CONFIG_DIR))).toEqual([chave(pastaDoGh(pessoal.raiz, 'a')), chave(pastaDoGh(pessoal.raiz, 'b')), chave(join(pastaDeDados, 'gh-vazio'))]);
    expect(registro().filter((c) => chave(c.GH_CONFIG_DIR) === chave(recusada()))).toEqual([]);
    expect(registro().filter((c) => c.argv[0] === 'auth' && (c.argv[1] === 'switch' || c.argv[1] === 'token'))).toEqual([]);
  }, 120_000);
});
