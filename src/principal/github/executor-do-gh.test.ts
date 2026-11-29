import { describe, expect, it } from 'vitest';
import { CONSULTA_DOS_AVISOS, ambienteDoGh, argumentosDoGh, criarExecutorDoGh, type PedidoAoGh, type SubirGh } from './executor-do-gh';

const GH = 'C:\\gh\\gh.exe';

/** Todo pedido que a lista fechada aceita, um de cada operação. */
const TODOS: PedidoAoGh[] = [
  { operacao: 'listar-prs', dono: 'dono', nome: 'repo', branch: 'feat/x' },
  { operacao: 'ver-pr', dono: 'dono', nome: 'repo', numero: 7 },
  { operacao: 'conversas', dono: 'dono', nome: 'repo', numero: 7 },
  { operacao: 'lancamentos-do-mimic' },
  { operacao: 'baixar-do-mimic', etiqueta: 'v1.2.3', arquivo: 'Mimic-1.2.3-abcdef0-windows-x64.zip', pasta: 'C:\\dados\\atualizacao' },
  { operacao: 'contas-do-gh' },
  { operacao: 'sair-da-conta-do-gh', login: 'alguem' },
  { operacao: 'avisos-da-conta' },
];

/** Um `gh` de mentira que só termina quando o teste manda. */
function montar(ambiente: NodeJS.ProcessEnv = { SystemRoot: 'C:\\Windows' }) {
  const subidos: Array<{ args: string[]; env: Record<string, string>; terminar: () => void }> = [];
  const subir: SubirGh = (_arquivo, args, opcoes, aoTerminar) => {
    subidos.push({ args, env: opcoes.env, terminar: () => aoTerminar(null, '', '') });
    return { pid: undefined, kill: () => true };
  };
  const executar = criarExecutorDoGh({ subir, ambiente: () => ambiente, matar: () => undefined });
  return { executar, subidos };
}

const esperar = () => new Promise((r) => setTimeout(r, 0));

describe('avisos da conta (F-18, D-316)', () => {
  it('avisos-da-conta: argumentos fixos e a consulta sem title, body nem name', () => {
    expect(argumentosDoGh({ operacao: 'avisos-da-conta' })).toEqual(['api', 'graphql', '--hostname', 'github.com', '--include', '-f', `query=${CONSULTA_DOS_AVISOS}`]);
    expect(CONSULTA_DOS_AVISOS).toMatch(/^query MimicAvisos\b/);
    expect(CONSULTA_DOS_AVISOS).toContain('viewer { login }');
    for (const busca of ['pedidos', 'minhas', 'revisadas', 'fechadas']) expect(CONSULTA_DOS_AVISOS).toContain(` ${busca}: search(type: ISSUE, first: `);
    for (const termo of ['is:pr is:open review-requested:@me', 'is:pr is:open author:@me', 'is:pr is:open reviewed-by:@me -author:@me', 'is:pr is:closed author:@me']) expect(CONSULTA_DOS_AVISOS).toContain(termo);
    expect(CONSULTA_DOS_AVISOS.match(/sort:updated-desc/g)).toHaveLength(4);
    expect(CONSULTA_DOS_AVISOS.match(/archived:false/g)).toHaveLength(4);
    expect(CONSULTA_DOS_AVISOS.match(/id number repository \{ name owner \{ login \} \}/g)).toHaveLength(4);
    // Para quem foi o pedido: o login de uma pessoa (só comparado) ou só o tipo do time, sem nome nem slug.
    expect(CONSULTA_DOS_AVISOS).toContain('... on ReviewRequestedEvent { id createdAt requestedReviewer { ... on User { login } ... on Team { __typename } } }');
    expect(CONSULTA_DOS_AVISOS).not.toMatch(/\bslug\b/);
    expect(CONSULTA_DOS_AVISOS).not.toMatch(/\btitle\b/);
    expect(CONSULTA_DOS_AVISOS).not.toMatch(/\bbody\b/);
    // `name` só como o nome do repositório, nunca o de uma pessoa.
    expect(CONSULTA_DOS_AVISOS.replaceAll('repository { name owner', '')).not.toMatch(/\bname\b/);
    // Texto fixo: nenhuma variável entra.
    expect(CONSULTA_DOS_AVISOS).not.toContain('$');
  });

  it('CA-18.18: a soma dos first da consulta é 50', () => {
    const firsts = [...CONSULTA_DOS_AVISOS.matchAll(/\bfirst: (\d+)/g)].map((m) => Number(m[1]));
    expect(firsts).toEqual([10, 20, 10, 10]);
    expect(firsts.reduce((a, b) => a + b, 0)).toBe(50);
  });
});

describe('executor do gh (F-17, R-17.12)', () => {
  it('nenhum pedido possível gera auth switch nem auth token', () => {
    for (const pedido of TODOS) {
      const args = argumentosDoGh(pedido) ?? [];
      expect(args[0] === 'auth' && (args[1] === 'switch' || args[1] === 'token'), pedido.operacao).toBe(false);
    }
    for (const operacao of ['trocar-conta-do-gh', 'token-da-conta']) expect(argumentosDoGh({ operacao, login: 'alguem' } as unknown as PedidoAoGh)).toBeNull();
  });

  it('a fila interativa não espera um download em curso', async () => {
    const t = montar();
    void t.executar(GH, TODOS[4]!, { pasta: null, fila: 'download' });
    const pr = t.executar(GH, TODOS[0]!, { pasta: null, fila: 'interativa' });
    await esperar();
    expect(t.subidos.map((s) => s.args[0])).toEqual(['release', 'pr']);
    t.subidos[1]!.terminar();
    expect(await pr).toMatchObject({ tipo: 'saiu', codigo: 0 });
  });

  it('CA-18.9: pedidos de fundo esperam um ao outro e não a interativa', async () => {
    const t = montar();
    const primeiro = t.executar(GH, { operacao: 'lancamentos-do-mimic' }, { pasta: null, fila: 'fundo' });
    const segundo = t.executar(GH, { operacao: 'contas-do-gh' }, { pasta: null, fila: 'fundo' });
    void t.executar(GH, TODOS[1]!, { pasta: null, fila: 'interativa' });
    await esperar();
    expect(t.subidos.map((s) => s.args[0])).toEqual(['api', 'pr']);
    t.subidos[0]!.terminar();
    await primeiro;
    await esperar();
    expect(t.subidos.map((s) => s.args[0])).toEqual(['api', 'pr', 'auth']);
    t.subidos[2]!.terminar();
    expect(await segundo).toMatchObject({ tipo: 'saiu', codigo: 0 });
  });

  it('GH_TOKEN herdado não chega ao gh e a pasta pedida chega', async () => {
    const herdado = { SystemRoot: 'C:\\Windows', GH_TOKEN: 'x', GITHUB_TOKEN: 'y', GH_ENTERPRISE_TOKEN: 'z', GH_HOST: 'outro.host', GH_CONFIG_DIR: 'C:\\outra' };
    const t = montar(herdado);
    void t.executar(GH, { operacao: 'contas-do-gh' }, { pasta: 'C:\\Users\\eu\\.gh-savant', fila: 'interativa' });
    void t.executar(GH, { operacao: 'contas-do-gh' }, { pasta: null, fila: 'fundo' });
    await esperar();
    const [comPasta, padrao] = t.subidos.map((s) => s.env);
    for (const env of [comPasta!, padrao!]) {
      expect(env.GH_TOKEN).toBeUndefined();
      expect(env.GITHUB_TOKEN).toBeUndefined();
      expect(env.GH_ENTERPRISE_TOKEN).toBeUndefined();
      expect(env.GH_HOST).toBe('github.com');
      expect(env.GH_BROWSER).toBe('cmd /c exit');
      expect(env.BROWSER).toBe('cmd /c exit');
    }
    expect(comPasta!.GH_CONFIG_DIR).toBe('C:\\Users\\eu\\.gh-savant');
    expect(padrao!.GH_CONFIG_DIR).toBeUndefined();
    // Sem pasta, a herdada não passa (qualquer grafia).
    const semPasta = ambienteDoGh({ gh_config_dir: 'C:\\x', gh_token: 'y' }, GH, null);
    expect(Object.keys(semPasta).map((k) => k.toUpperCase())).not.toContain('GH_CONFIG_DIR');
    expect(Object.keys(semPasta).map((k) => k.toUpperCase())).not.toContain('GH_TOKEN');
  });
});
