import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { pastaTemClaude } from '../../src/principal/arquivos/existe-executavel';
import { pathDeTeste } from '../../src/principal/terminais/path-de-teste';
import { fotografar } from '../apoio/processos';
import { chamadasDoClaude, definirStatusDoClaude, PASTA_DO_CLAUDE_SUBSTITUTO, pathExtraDeTeste, sessoesDoClaude, sinalizarClaude } from '../apoio/terminais-na-interface';
import { pastaTemporaria } from '../apoio/temporaria';

// O substituto do Claude (testes/programas/bin-claude/claude.cmd), rodado como os terminais do artefato de teste o rodam: pelo
// pwsh, com o PATH que o principal monta (pathDeTeste, com as pastas extras que o abrirMimic passa em MIMIC_TESTE_PATH_EXTRA) e
// com USERPROFILE e HOME numa pasta temporária. Nada aqui usa o Claude real nem a pasta pessoal real.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const pastas: string[] = [];
const filhos: ChildProcess[] = [];
afterAll(() => {
  for (const filho of filhos) if (filho.pid !== undefined && filho.exitCode === null) spawnSync('taskkill', ['/T', '/F', '/PID', String(filho.pid)], { windowsHide: true });
  for (const pasta of pastas) rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

function novaPastaPessoal(): string {
  const pasta = pastaTemporaria('mimic-substituto-claude-');
  pastas.push(pasta);
  return pasta;
}

/** O ambiente de um terminal de teste: o PATH do principal e a pasta pessoal temporária. */
function ambienteDeTerminal(pastaPessoal: string): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [nome, valor] of Object.entries(process.env)) {
    if (valor !== undefined && !['PATH', 'USERPROFILE', 'HOME'].includes(nome.toUpperCase())) env[nome] = valor;
  }
  return { ...env, Path: pathDeTeste(process.env.PATH ?? '', pathExtraDeTeste(pastaPessoal), pastaTemClaude), USERPROFILE: pastaPessoal, HOME: pastaPessoal };
}

const argumentosDoPwsh = (comando: string) => ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', comando];

function rodar(pastaPessoal: string, comando: string): ChildProcess {
  const filho = spawn('pwsh', argumentosDoPwsh(`${comando}; exit $LASTEXITCODE`), { env: ambienteDeTerminal(pastaPessoal), windowsHide: true, stdio: 'ignore' });
  filhos.push(filho);
  return filho;
}

function saida(filho: ChildProcess): Promise<number | null> {
  if (filho.exitCode !== null) return Promise.resolve(filho.exitCode);
  return new Promise((resolver) => filho.once('exit', (codigo) => resolver(codigo)));
}

async function esperar<T>(ler: () => T, pronto: (valor: T) => boolean, prazoMs = 20_000): Promise<T> {
  const limite = Date.now() + prazoMs;
  for (;;) {
    const valor = ler();
    if (pronto(valor)) return valor;
    if (Date.now() > limite) throw new Error(`não ficou pronto em ${prazoMs} ms: ${JSON.stringify(valor)}`);
    await new Promise((resolver) => setTimeout(resolver, 100));
  }
}

/** FILETIME UTC (unidades de 100 ns desde 1601) em ms desde 1970. */
const filetimeEmMs = (filetime: string): number => Number(BigInt(filetime) / 10_000n) - 11_644_473_600_000;

describe('substituto do Claude', () => {
  it('o substituto grava a sessão com o pid e o procStart dele e registra pid e argumentos', { timeout: 60_000 }, async () => {
    const pessoal = novaPastaPessoal();
    const filho = rodar(pessoal, "claude --modelo 'a b' 2");
    const [sessao] = await esperar(() => sessoesDoClaude(pessoal), (sessoes) => sessoes.length === 1);
    expect(sessao!.sessionId).toMatch(UUID);
    expect(sessao!.procStart).toMatch(/^\d+$/);
    // A criação do processo pela tabela do Windows (outra fonte, em ms): o pid é o do node do substituto, e procStart é a criação dele.
    const processo = fotografar().find((p) => p.pid === sessao!.pid);
    expect(processo?.nome.toLowerCase()).toBe('node.exe');
    expect(Math.abs(filetimeEmMs(sessao!.procStart) - processo!.criado)).toBeLessThanOrEqual(1);
    expect(chamadasDoClaude(pessoal)).toEqual([{ pid: sessao!.pid, args: ['--modelo', 'a b', '2'] }]);
    // Sem sinal ele fica rodando; com claude-sair, sai com 0.
    await new Promise((resolver) => setTimeout(resolver, 1000));
    expect(filho.exitCode).toBeNull();
    sinalizarClaude(pessoal, 'sair');
    expect(await saida(filho)).toBe(0);
  });

  it('--resume X grava a sessão X', { timeout: 60_000 }, async () => {
    const pessoal = novaPastaPessoal();
    const uuid = '0f8e2a6c-1b3d-4e5f-9a7b-c8d9e0f1a2b3';
    const filho = rodar(pessoal, `claude --resume ${uuid}`);
    const [sessao] = await esperar(() => sessoesDoClaude(pessoal), (sessoes) => sessoes.length === 1);
    expect(sessao!.sessionId).toBe(uuid);
    expect(chamadasDoClaude(pessoal)).toEqual([{ pid: sessao!.pid, args: ['--resume', uuid] }]);
    sinalizarClaude(pessoal, 'sair');
    expect(await saida(filho)).toBe(0);
  });

  it('-p sai com 0', { timeout: 60_000 }, () => {
    const pessoal = novaPastaPessoal();
    const resultado = spawnSync('pwsh', argumentosDoPwsh("claude -p 'oi'; exit $LASTEXITCODE"), { env: ambienteDeTerminal(pessoal), windowsHide: true, encoding: 'utf8', timeout: 30_000 });
    expect(resultado.status).toBe(0);
    expect(chamadasDoClaude(pessoal).map((c) => c.args)).toEqual([['-p', 'oi']]);
  });

  it('claude-trocar reescreve o sessionId sem mudar o pid', { timeout: 60_000 }, async () => {
    const pessoal = novaPastaPessoal();
    const filho = rodar(pessoal, 'claude');
    const [antes] = await esperar(() => sessoesDoClaude(pessoal), (sessoes) => sessoes.length === 1);
    sinalizarClaude(pessoal, 'trocar');
    const [depois] = await esperar(() => sessoesDoClaude(pessoal), (sessoes) => sessoes.length === 1 && sessoes[0]!.sessionId !== antes!.sessionId);
    expect(depois!.sessionId).toMatch(UUID);
    expect(depois!.pid).toBe(antes!.pid);
    expect(depois!.procStart).toBe(antes!.procStart);
    expect(filho.exitCode).toBeNull();
    sinalizarClaude(pessoal, 'sair');
    expect(await saida(filho)).toBe(0);
  });

  it('claude-status waiting regrava o status com o mesmo pid e procStart', { timeout: 60_000 }, async () => {
    const pessoal = novaPastaPessoal();
    const filho = rodar(pessoal, 'claude');
    const [antes] = await esperar(() => sessoesDoClaude(pessoal), (sessoes) => sessoes.length === 1);
    expect(antes!.status).toBe('busy');
    definirStatusDoClaude(pessoal, 'waiting');
    const [espera] = await esperar(() => sessoesDoClaude(pessoal), (sessoes) => sessoes.length === 1 && sessoes[0]!.status === 'waiting');
    expect(espera!.waitingFor).toBe('input needed');
    expect(espera!.pid).toBe(antes!.pid);
    expect(espera!.procStart).toBe(antes!.procStart);
    expect(espera!.sessionId).toBe(antes!.sessionId);
    // O sinal é consumido; idle regrava sem waitingFor.
    expect(existsSync(join(pessoal, 'claude-status'))).toBe(false);
    definirStatusDoClaude(pessoal, 'idle');
    const [livre] = await esperar(() => sessoesDoClaude(pessoal), (sessoes) => sessoes.length === 1 && sessoes[0]!.status === 'idle');
    expect(livre!.waitingFor).toBeUndefined();
    expect(livre!.procStart).toBe(antes!.procStart);
    sinalizarClaude(pessoal, 'sair');
    expect(await saida(filho)).toBe(0);
  });

  it('o claude resolvido nos terminais de teste é o substituto', { timeout: 60_000 }, () => {
    const pessoal = novaPastaPessoal();
    const env = ambienteDeTerminal(pessoal);
    const resultado = spawnSync('pwsh', argumentosDoPwsh('(Get-Command claude -All).Source; "--"; (Get-Command node).Source'), { env, windowsHide: true, encoding: 'utf8', timeout: 30_000 });
    expect(resultado.status).toBe(0);
    const [claudes, node] = resultado.stdout.trim().split(/\r?\n--\r?\n/);
    // Todo `claude` que o pwsh acha é o substituto: nenhum Claude real sobra no PATH.
    expect(claudes!.split(/\r?\n/)).toEqual([join(PASTA_DO_CLAUDE_SUBSTITUTO, 'claude.cmd')]);
    // O node continua achado (o do teste, ligado na pasta pessoal temporária), mesmo que o do sistema estivesse junto de um Claude.
    expect(node!.trim().toLowerCase().startsWith(pessoal.toLowerCase())).toBe(true);
    const comClaude = env.Path!.split(';').filter((pasta) => pasta !== PASTA_DO_CLAUDE_SUBSTITUTO && pastaTemClaude(pasta));
    expect(comClaude).toEqual([]);
  });
});
