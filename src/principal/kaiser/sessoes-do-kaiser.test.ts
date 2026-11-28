import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import { describe, expect, it, vi } from 'vitest';
import type { EventoDoKaiser } from '../../compartilhado/kaiser/contrato';
import { ambienteDoClaude, argumentosDoClaude, criarKaiser, type SubirClaude } from './sessoes-do-kaiser';

vi.mock('../log/log', () => ({ registrar: () => undefined }));

// D-264: cada pergunta roda um `claude -p` sem shell, com a pergunta pela entrada padrão.

function processoDeMentira() {
  const filho = new EventEmitter() as EventEmitter & { stdout: PassThrough; stderr: PassThrough; stdin: PassThrough; pid: number };
  filho.stdout = new PassThrough();
  filho.stderr = new PassThrough();
  filho.stdin = new PassThrough();
  filho.pid = 42;
  let entrada = '';
  filho.stdin.on('data', (d: Buffer) => (entrada += d.toString()));
  return { filho, entrada: () => entrada };
}

function montar() {
  const eventos: EventoDoKaiser[] = [];
  const chamadas: { arquivo: string; args: string[]; cwd: string; env: NodeJS.ProcessEnv }[] = [];
  let atual = processoDeMentira();
  const subir: SubirClaude = (arquivo, args, opcoes) => {
    atual = processoDeMentira();
    chamadas.push({ arquivo, args, cwd: opcoes.cwd, env: opcoes.env });
    return atual.filho as unknown as ChildProcessWithoutNullStreams;
  };
  const matar = vi.fn((filho: ChildProcessWithoutNullStreams) => filho.emit('close', 1));
  const kaiser = criarKaiser({ localizar: () => Promise.resolve('C:\\npm\\claude.exe'), emitir: (e) => eventos.push(e), subir, matar, ambiente: () => ({ PATH: 'x', CLAUDECODE: '1', ELECTRON_RUN_AS_NODE: '1' }) });
  const escrever = (obj: unknown) => atual.filho.stdout.write(`${JSON.stringify(obj)}\n`);
  return { kaiser, eventos, chamadas, escrever, processo: () => atual, matar };
}

const esperar = () => new Promise((r) => setTimeout(r, 0));

describe('argumentosDoClaude e ambienteDoClaude', () => {
  it('argumentos fixos; só continua sessão com id bem formado', () => {
    expect(argumentosDoClaude(undefined)).not.toContain('--resume');
    expect(argumentosDoClaude('abc-123').slice(-2)).toEqual(['--resume', 'abc-123']);
    expect(argumentosDoClaude('--dangerously-skip-permissions x')).not.toContain('--resume');
    expect(argumentosDoClaude(undefined)).toContain('acceptEdits');
  });

  it('tira as variáveis do Electron e do Claude Code que abriu o Mimic', () => {
    expect(ambienteDoClaude({ PATH: 'p', CLAUDECODE: '1', CLAUDE_CODE_ENTRYPOINT: 'cli', ELECTRON_RUN_AS_NODE: '1', USERPROFILE: 'u' })).toEqual({ PATH: 'p', USERPROFILE: 'u' });
  });

  it('R-17.12: tira as cinco variáveis do gh herdadas (em qualquer caixa) e põe a pasta do gh da conta do projeto', () => {
    const base = { PATH: 'p', GH_CONFIG_DIR: 'C:\\herdada', gh_token: 'x', GITHUB_TOKEN: 'x', GH_ENTERPRISE_TOKEN: 'x', GH_HOST: 'h' };
    expect(ambienteDoClaude(base, { pasta: 'C:\\Users\\eu\\.config\\gh-trabalho' })).toEqual({ PATH: 'p', GH_CONFIG_DIR: 'C:\\Users\\eu\\.config\\gh-trabalho' });
    // Sem `ghdir` ou "Nenhum": a variável não é definida (a pasta padrão do gh), e nenhuma herdada passa.
    expect(ambienteDoClaude(base, { pasta: null })).toEqual({ PATH: 'p' });
    expect(ambienteDoClaude(base)).toEqual({ PATH: 'p' });
  });

  it('R-17.12: a sessão sobe com o ambiente da conta pedida', async () => {
    const t = montar();
    await t.kaiser.enviar('c9', 'C:\\proj', 'oi', { pasta: 'C:\\gh-vazio' });
    expect(t.chamadas[0]!.env).toEqual({ PATH: 'x', GH_CONFIG_DIR: 'C:\\gh-vazio' });
  });
});

describe('criarKaiser', () => {
  it('manda a pergunta pela entrada padrão, na raiz, e repassa texto, ferramenta e fim', async () => {
    const t = montar();
    expect(await t.kaiser.enviar('c1', 'C:\\proj', 'oi, Kaiser')).toBe('iniciado');
    expect(t.chamadas[0]).toMatchObject({ arquivo: 'C:\\npm\\claude.exe', cwd: 'C:\\proj' });
    expect(t.chamadas[0]!.env).toEqual({ PATH: 'x' });
    expect(t.chamadas[0]!.args).not.toContain('oi, Kaiser');
    await esperar();
    expect(t.processo().entrada()).toBe('oi, Kaiser');

    t.escrever({ type: 'system', subtype: 'init', session_id: 'sess-1' });
    t.escrever({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Feito' } } });
    t.escrever({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Edit', input: { file_path: 'C:\\proj\\a.ts' } }] } });
    t.escrever({ type: 'result', subtype: 'success', is_error: false, result: 'Feito', duration_ms: 900 });
    t.processo().filho.stdout.end();
    await esperar();
    t.processo().filho.emit('close', 0);

    expect(t.eventos).toEqual([
      { conversaId: 'c1', tipo: 'inicio' },
      { conversaId: 'c1', tipo: 'texto', texto: 'Feito' },
      { conversaId: 'c1', tipo: 'ferramenta', nome: 'Edit', resumo: 'a.ts' },
      { conversaId: 'c1', tipo: 'fim', duracaoMs: 900 },
    ]);

    // A pergunta seguinte continua a mesma sessão.
    await t.kaiser.enviar('c1', 'C:\\proj', 'e agora?');
    expect(t.chamadas[1]!.args.slice(-2)).toEqual(['--resume', 'sess-1']);
  });

  it('sem deltas, o texto do resultado vira a resposta', async () => {
    const t = montar();
    await t.kaiser.enviar('c2', 'C:\\proj', 'x');
    t.escrever({ type: 'result', subtype: 'success', is_error: false, result: 'Só o resultado', duration_ms: 5 });
    await esperar();
    t.processo().filho.emit('close', 0);
    expect(t.eventos.map((e) => e.tipo)).toEqual(['inicio', 'texto', 'fim']);
  });

  it('uma resposta por vez na mesma conversa', async () => {
    const t = montar();
    await t.kaiser.enviar('c3', 'C:\\proj', 'x');
    expect(await t.kaiser.enviar('c3', 'C:\\proj', 'y')).toBe('ocupado');
  });

  it('parar mata o processo e avisa "interrompido"', async () => {
    const t = montar();
    await t.kaiser.enviar('c4', 'C:\\proj', 'x');
    t.kaiser.parar('c4');
    expect(t.matar).toHaveBeenCalledTimes(1);
    expect(t.eventos.at(-1)).toMatchObject({ tipo: 'erro', motivo: 'interrompido' });
  });

  it('saída sem resultado é falha, com o código de saída', async () => {
    const t = montar();
    await t.kaiser.enviar('c5', 'C:\\proj', 'x');
    t.processo().filho.emit('close', 2);
    expect(t.eventos.at(-1)).toMatchObject({ tipo: 'erro', motivo: 'falhou' });
  });

  it('sem Claude Code instalado não sobe nada', async () => {
    const subir = vi.fn();
    const kaiser = criarKaiser({ localizar: () => Promise.resolve(null), emitir: () => undefined, subir });
    expect(await kaiser.enviar('c6', 'C:\\proj', 'x')).toBe('claude-nao-encontrado');
    expect(subir).not.toHaveBeenCalled();
  });
});

describe('memória das sessões (D-267)', () => {
  it('lê as sessões guardadas, ignora as mal formadas e grava a cada sessão nova', async () => {
    const gravadas: Record<string, string>[] = [];
    const memoria = { ler: () => ({ c1: 'sess-antiga', 'c 2': 'x', c3: '--pior' }), gravar: (s: Record<string, string>) => gravadas.push(s) };
    let args: string[] = [];
    const filho = processoDeMentira().filho;
    const kaiser = criarKaiser({
      localizar: () => Promise.resolve('claude.exe'),
      emitir: () => undefined,
      memoria,
      subir: (_a, a) => {
        args = a;
        return filho as unknown as ChildProcessWithoutNullStreams;
      },
    });
    await kaiser.enviar('c1', 'C:\\proj', 'continua');
    expect(args.slice(-2)).toEqual(['--resume', 'sess-antiga']);
    filho.stdout.write(`${JSON.stringify({ type: 'system', subtype: 'init', session_id: 'sess-nova' })}\n`);
    await esperar();
    expect(gravadas.at(-1)).toEqual({ c1: 'sess-nova' });
  });
});
