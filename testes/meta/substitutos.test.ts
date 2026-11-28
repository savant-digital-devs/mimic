import { spawnSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { pastaTemClaude } from '../../src/principal/arquivos/existe-executavel';
import { pathDeTeste } from '../../src/principal/terminais/path-de-teste';
import { abrirMimic } from '../apoio/abrir-mimic';
import { criarPastaPessoal, escreverCenarioDoGh, pastaDoGh, type OpcoesDaPastaPessoal, type PastaPessoal } from '../apoio/pasta-pessoal';
import { criarRepositorio, gitDeTeste } from '../apoio/repositorios';
import { pathExtraDeTeste } from '../apoio/terminais-na-interface';
import { pastaTemporaria } from '../apoio/temporaria';

// O substituto do gh (testes/programas/gh-substituto.mjs e gh.cmd), a pasta pessoal temporária e os repositórios de teste.
// Nada aqui usa o gh real, o git configurado do usuário nem a pasta pessoal real.

const SUBSTITUTO = resolve('testes', 'programas', 'gh-substituto.mjs');
const pastas: string[] = [];
afterAll(() => {
  for (const pasta of pastas) rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

async function pessoalDeTeste(opcoes: OpcoesDaPastaPessoal = {}): Promise<PastaPessoal> {
  const pessoal = await criarPastaPessoal(opcoes);
  pastas.push(pessoal.raiz);
  return pessoal;
}

/** O substituto pelo node dos testes, como o executor o roda: ambiente mínimo mais o da pasta pessoal temporária. */
function rodarGh(pessoal: PastaPessoal, args: string[], extra: Record<string, string> = {}, cwd = pessoal.raiz) {
  const env = { SystemRoot: process.env.SystemRoot ?? 'C:\\Windows', ...pessoal.env, ...extra };
  const filho = spawnSync(process.execPath, [SUBSTITUTO, ...args], { env, cwd, encoding: 'utf8', windowsHide: true });
  return { codigo: filho.status, saida: filho.stdout.trim(), erro: filho.stderr.trim() };
}

interface Chamada {
  argv: string[];
  cwd: string;
  GH_CONFIG_DIR: string | null;
  hora: string;
}

const registroDe = (pessoal: PastaPessoal): Chamada[] =>
  readFileSync(pessoal.env.MIMIC_TESTE_GH_REGISTRO!, 'utf8')
    .split('\n')
    .filter((linha) => linha.trim() !== '')
    .map((linha) => JSON.parse(linha) as Chamada);

describe('substituto do gh', () => {
  it('o substituto responde a conta da pasta pedida', { timeout: 30_000 }, async () => {
    const pessoal = await pessoalDeTeste({
      contasGh: { padrao: { login: 'dona', logado: true }, ana: { login: 'ana', logado: true }, bia: { login: 'bia', logado: true, acessoAoMimic: true }, cris: { login: 'cris', logado: false } },
    });
    const login = (nome?: string) => {
      const resposta = rodarGh(pessoal, ['api', 'user'], nome === undefined ? {} : { GH_CONFIG_DIR: pastaDoGh(pessoal.raiz, nome) });
      return resposta.codigo === 0 ? (JSON.parse(resposta.saida) as { login: string }).login : `erro ${String(resposta.codigo)}`;
    };
    expect(login('ana')).toBe('ana');
    expect(login('bia')).toBe('bia');
    expect(login()).toBe('dona');
    expect(login('cris')).toBe('erro 4');
    // `auth status --json hosts` descreve só a conta da pasta, como o gh faz por GH_CONFIG_DIR.
    const estado = rodarGh(pessoal, ['auth', 'status', '--hostname', 'github.com', '--json', 'hosts'], { GH_CONFIG_DIR: pastaDoGh(pessoal.raiz, 'ana') });
    expect(JSON.parse(estado.saida)).toEqual({ hosts: { 'github.com': [expect.objectContaining({ login: 'ana', active: true, state: 'success' })] } });
    // Os lançamentos do Mimic só aparecem para a conta com acesso.
    const lancamentos = (nome: string) => rodarGh(pessoal, ['api', '--hostname', 'github.com', 'repos/savant-digital-devs/mimic/releases?per_page=20'], { GH_CONFIG_DIR: pastaDoGh(pessoal.raiz, nome) }).codigo;
    expect([lancamentos('ana'), lancamentos('bia')]).toEqual([1, 0]);
  });

  it('o substituto responde a consulta MimicAvisos com status, Date e corpo do cenário da pasta pedida', { timeout: 30_000 }, async () => {
    const corpo = { data: { pedidos: { nodes: [{ number: 7 }] } } };
    const pessoal = await pessoalDeTeste({
      contasGh: {
        ana: { login: 'ana', logado: true, avisos: { cabecalhos: { 'X-Ratelimit-Remaining': '4999' }, corpo } },
        bia: { login: 'bia', logado: true, avisos: { status: 403, corpo: { message: 'Forbidden' } } },
        cris: { login: 'cris', logado: false },
      },
    });
    const consulta = ['api', 'graphql', '--include', '-f', 'query=query MimicAvisos { viewer { login } }'];
    const antes = Date.now();
    const ana = rodarGh(pessoal, consulta, { GH_CONFIG_DIR: pastaDoGh(pessoal.raiz, 'ana') });
    const [linha, ...resto] = ana.saida.split(/\r?\n/);
    expect(ana.codigo).toBe(0);
    expect(linha).toBe('HTTP/2.0 200 OK');
    const vazia = resto.indexOf('');
    const cabecalhos = Object.fromEntries(resto.slice(0, vazia).map((l) => [l.slice(0, l.indexOf(':')), l.slice(l.indexOf(':') + 2)]));
    expect(cabecalhos['X-Ratelimit-Remaining']).toBe('4999');
    // Date padrão: a hora atual em RFC 7231 (precisão de segundos).
    expect(cabecalhos.Date).toMatch(/^[A-Z][a-z]{2}, \d{2} [A-Z][a-z]{2} \d{4} \d{2}:\d{2}:\d{2} GMT$/);
    expect(Math.abs(Date.parse(cabecalhos.Date!) - antes)).toBeLessThan(30_000);
    expect(JSON.parse(resto.slice(vazia + 1).join('\n'))).toEqual(corpo);
    // Outra pasta, outro cenário; o 403 sai com 1.
    const bia = rodarGh(pessoal, consulta, { GH_CONFIG_DIR: pastaDoGh(pessoal.raiz, 'bia') });
    expect(bia.codigo).toBe(1);
    expect(bia.saida.split(/\r?\n/)[0]).toBe('HTTP/2.0 403 Forbidden');
    // Sem login, o mesmo de hoje.
    expect(rodarGh(pessoal, consulta, { GH_CONFIG_DIR: pastaDoGh(pessoal.raiz, 'cris') }).codigo).toBe(4);
    // A chamada fica no registro com argv e GH_CONFIG_DIR.
    expect(registroDe(pessoal).filter((c) => c.argv.includes('graphql')).map((c) => c.GH_CONFIG_DIR)).toEqual([pastaDoGh(pessoal.raiz, 'ana'), pastaDoGh(pessoal.raiz, 'bia'), pastaDoGh(pessoal.raiz, 'cris')]);
    // Trocar o cenário com o substituto já em uso vale na chamada seguinte.
    await escreverCenarioDoGh(pessoal.raiz, 'ana', { login: 'ana', logado: true, avisos: { status: 500, corpo: {} } });
    expect(rodarGh(pessoal, consulta, { GH_CONFIG_DIR: pastaDoGh(pessoal.raiz, 'ana') }).saida.split(/\r?\n/)[0]).toBe('HTTP/2.0 500 Internal Server Error');
  });

  it('o substituto responde 429 com retry-after e sai com 1', { timeout: 30_000 }, async () => {
    const pessoal = await pessoalDeTeste({ contasGh: { ana: { login: 'ana', logado: true, avisos: { status: 429, cabecalhos: { 'Retry-After': '120' }, corpo: { message: 'rate limit' } } } } });
    const resposta = rodarGh(pessoal, ['api', 'graphql', '--include', '-f', 'query=query MimicAvisos { x }'], { GH_CONFIG_DIR: pastaDoGh(pessoal.raiz, 'ana') });
    expect(resposta.codigo).toBe(1);
    const linhas = resposta.saida.split(/\r?\n/);
    expect(linhas[0]).toBe('HTTP/2.0 429 Too Many Requests');
    expect(linhas).toContain('Retry-After: 120');
    expect(linhas.some((l) => l.startsWith('Date: '))).toBe(true);
    expect(JSON.parse(linhas[linhas.indexOf('') + 1]!)).toEqual({ message: 'rate limit' });
    // Um `codigo` explícito vale no lugar do padrão.
    await escreverCenarioDoGh(pessoal.raiz, 'ana', { login: 'ana', logado: true, avisos: { status: 200, codigo: 7 } });
    expect(rodarGh(pessoal, ['api', 'graphql', '--include', '-f', 'query=query MimicAvisos { x }'], { GH_CONFIG_DIR: pastaDoGh(pessoal.raiz, 'ana') }).codigo).toBe(7);
  });

  it('o substituto responde pr list e pr view pelo cenário da conta', { timeout: 30_000 }, async () => {
    const pessoal = await pessoalDeTeste({ contasGh: { ana: { login: 'ana', logado: true } } });
    const pasta = pastaDoGh(pessoal.raiz, 'ana');
    writeFileSync(
      join(pasta, 'substituto.json'),
      JSON.stringify({ login: 'ana', logado: true, prs: { 'Dono/repo': [{ number: 7, headRefName: 'x' }, { number: 8, headRefName: 'y' }] }, pr: { 'Dono/repo#7': { number: 7, title: 'um' } } }),
    );
    const env = { GH_CONFIG_DIR: pasta };
    expect(JSON.parse(rodarGh(pessoal, ['pr', 'list', '--repo', 'github.com/Dono/repo', '--head=y', '--state', 'all'], env).saida)).toEqual([{ number: 8, headRefName: 'y' }]);
    expect(JSON.parse(rodarGh(pessoal, ['pr', 'view', '7', '--repo', 'github.com/Dono/repo'], env).saida)).toEqual({ number: 7, title: 'um' });
    expect(rodarGh(pessoal, ['pr', 'view', '9', '--repo', 'github.com/Dono/repo'], env).codigo).toBe(1);
  });

  it('o substituto registra auth switch e auth token', { timeout: 30_000 }, async () => {
    const pessoal = await pessoalDeTeste({ contasGh: { ana: { login: 'ana', logado: true } } });
    const pasta = pastaDoGh(pessoal.raiz, 'ana');
    expect(rodarGh(pessoal, ['auth', 'switch', '--hostname', 'github.com', '--user=ana'], { GH_CONFIG_DIR: pasta }).codigo).toBe(0);
    expect(rodarGh(pessoal, ['auth', 'token', '--hostname', 'github.com', '--user=ana'], { GH_CONFIG_DIR: pasta }).saida).toMatch(/^gho_/);
    const registro = registroDe(pessoal);
    expect(registro.map((r) => r.argv.slice(0, 2).join(' '))).toEqual(['auth switch', 'auth token']);
    expect(registro[0]).toMatchObject({ argv: ['auth', 'switch', '--hostname', 'github.com', '--user=ana'], GH_CONFIG_DIR: pasta });
    expect(registro[1]!.cwd.toLowerCase()).toBe(pessoal.raiz.toLowerCase());
    expect(Number.isNaN(Date.parse(registro[0]!.hora))).toBe(false);
  });

  it('o gh.cmd dos terminais roda o substituto com o PATH de teste e a pasta pessoal temporária', { timeout: 30_000 }, async () => {
    const pessoal = await pessoalDeTeste({ contasGh: { padrao: { login: 'dona', logado: true } } });
    const env: Record<string, string> = {};
    for (const [nome, valor] of Object.entries(process.env)) if (valor !== undefined && !['PATH', 'USERPROFILE', 'HOME', 'APPDATA'].includes(nome.toUpperCase())) env[nome] = valor;
    Object.assign(env, pessoal.env, { Path: pathDeTeste(process.env.PATH ?? '', pathExtraDeTeste(pessoal.raiz), pastaTemClaude) });
    const filho = spawnSync('pwsh', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', 'gh api user'], { env, encoding: 'utf8', windowsHide: true });
    expect(JSON.parse(filho.stdout)).toEqual({ login: 'dona' });
    expect(registroDe(pessoal).map((r) => r.argv)).toEqual([['api', 'user']]);
  });
});

describe('pasta pessoal temporária', () => {
  it('abrirMimic sem pastaPessoal não usa o USERPROFILE real nem o APPDATA real', { timeout: 120_000 }, async () => {
    const mimic = await abrirMimic();
    try {
      const visto = await mimic.app.evaluate(({ app }) => ({
        casa: app.getPath('home'),
        appData: app.getPath('appData'),
        env: Object.fromEntries(['HOME', 'USERPROFILE', 'XDG_CONFIG_HOME', 'APPDATA', 'LOCALAPPDATA', 'MIMIC_TESTE_PERFIS', 'GIT_CONFIG_GLOBAL'].map((nome) => [nome, process.env[nome] ?? ''])),
      }));
      const raiz = mimic.pastaPessoal.toLowerCase();
      const real = [homedir(), process.env.USERPROFILE ?? '', process.env.APPDATA ?? ''].map((pasta) => pasta.toLowerCase());
      expect(raiz).not.toBe(homedir().toLowerCase());
      for (const caminho of [visto.casa, visto.appData, ...Object.values(visto.env)]) {
        expect(caminho.toLowerCase().startsWith(raiz), caminho).toBe(true);
        expect(real.includes(caminho.toLowerCase()), caminho).toBe(false);
      }
    } finally {
      await mimic.fechar();
    }
  });

  it('criarRepositorio não lê o .gitconfig real', { timeout: 30_000 }, async () => {
    // O "real" aqui é um arquivo canário que o processo do teste aponta como configuração global do usuário.
    const raizDoCanario = pastaTemporaria('mimic-canario-');
    pastas.push(raizDoCanario);
    const canario = join(raizDoCanario, 'gitconfig-real');
    writeFileSync(canario, '[init]\n\tdefaultBranch = canario-real\n[user]\n\temail = real@canario.invalid\n');
    const antes = { GIT_CONFIG_GLOBAL: process.env.GIT_CONFIG_GLOBAL, HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE };
    Object.assign(process.env, { GIT_CONFIG_GLOBAL: canario, HOME: raizDoCanario, USERPROFILE: raizDoCanario });
    try {
      const pessoal = await pessoalDeTeste();
      const pasta = join(pessoal.raiz, 'repo');
      await criarRepositorio(pasta, pessoal.env, { origin: 'git@github.com:Dono/repo.git', email: 'local@exemplo.invalid' });
      expect((await gitDeTeste(pasta, pessoal.env, 'branch', '--show-current')).trim()).toBe('main');
      expect((await gitDeTeste(pasta, pessoal.env, 'remote', 'get-url', 'origin')).trim()).toBe('git@github.com:Dono/repo.git');
      expect((await gitDeTeste(pasta, pessoal.env, 'config', '--local', 'user.email')).trim()).toBe('local@exemplo.invalid');
      const origens = await gitDeTeste(pasta, pessoal.env, 'config', '--list', '--show-origin');
      expect(origens).not.toContain('canario');
      expect(origens).not.toContain('real@');
      // Sem e-mail pedido, nenhum e-mail efetivo existe: o canário também não vaza por aí.
      const outra = join(pessoal.raiz, 'outra');
      await criarRepositorio(outra, pessoal.env, {});
      expect(await gitDeTeste(outra, pessoal.env, 'config', '--get-all', 'user.email').catch(() => 'nenhum')).toBe('nenhum');
    } finally {
      for (const [nome, valor] of Object.entries(antes)) {
        if (valor === undefined) delete process.env[nome];
        else process.env[nome] = valor;
      }
    }
  });
});
