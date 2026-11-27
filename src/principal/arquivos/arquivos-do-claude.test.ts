import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarJuncao } from '../../../testes/apoio/disco-windows';
import { apagarArquivoDoClaude, gravarArquivoDoClaude, LIMITE_DO_AVATAR_EM_BYTES, listarArquivosDoClaude } from './arquivos-do-claude';

// D-271: personas e skills são os arquivos do Claude Code, no projeto ou na pasta global.

let base = '';
let projeto = '';
let claude = '';

beforeEach(() => {
  base = realpathSync.native(mkdtempSync(join(tmpdir(), 'mimic-claude-')));
  projeto = join(base, 'projeto');
  claude = join(projeto, '.claude');
  mkdirSync(projeto);
});

afterEach(() => rmSync(base, { recursive: true, force: true }));

describe('agentes', () => {
  it('grava, lista e apaga, criando a pasta quando falta', async () => {
    expect(await listarArquivosDoClaude(claude, projeto, 'agente', 'projeto')).toEqual([]);
    expect(await gravarArquivoDoClaude(claude, projeto, 'agente', 'rollo', '---\nname: rollo\n---\nOi')).toEqual({ ok: true, valor: null });
    expect(readFileSync(join(claude, 'agents', 'rollo.md'), 'utf8')).toBe('---\nname: rollo\n---\nOi');
    expect(await listarArquivosDoClaude(claude, projeto, 'agente', 'projeto')).toEqual([{ escopo: 'projeto', nome: 'rollo', texto: '---\nname: rollo\n---\nOi' }]);
    expect(await apagarArquivoDoClaude(claude, projeto, 'agente', 'rollo')).toEqual({ ok: true, valor: null });
    expect(existsSync(join(claude, 'agents', 'rollo.md'))).toBe(false);
  });

  it('recusa nome fora do formato (nada de caminho)', async () => {
    for (const nome of ['../fora', 'Rollo', 'a/b', '', 'a--b', '-a', 'x'.repeat(65)]) {
      expect(await gravarArquivoDoClaude(claude, projeto, 'agente', nome, 'x')).toMatchObject({ ok: false, erro: { codigo: 'ENTRADA_INVALIDA' } });
    }
  });

  it('a listagem ignora o que não é .md com nome válido', async () => {
    mkdirSync(join(claude, 'agents'), { recursive: true });
    writeFileSync(join(claude, 'agents', 'ok.md'), 'a');
    writeFileSync(join(claude, 'agents', 'Maiuscula.md'), 'b');
    writeFileSync(join(claude, 'agents', 'nota.txt'), 'c');
    mkdirSync(join(claude, 'agents', 'pasta.md'));
    expect((await listarArquivosDoClaude(claude, projeto, 'agente', 'projeto')).map((a) => a.nome)).toEqual(['ok']);
  });

  it('D-287: a foto em agents/avatares vem como data:, e foto grande demais ou vazia é ignorada', async () => {
    const agentes = join(claude, 'agents');
    mkdirSync(join(agentes, 'avatares'), { recursive: true });
    for (const nome of ['radahn', 'rennala', 'gideon', 'sem-foto']) writeFileSync(join(agentes, `${nome}.md`), 'x');
    writeFileSync(join(agentes, 'avatares', 'radahn.jpg'), Buffer.from([0xff, 0xd8, 0xff, 0xe0]));
    writeFileSync(join(agentes, 'avatares', 'rennala.png'), Buffer.alloc(LIMITE_DO_AVATAR_EM_BYTES + 1));
    writeFileSync(join(agentes, 'avatares', 'gideon.webp'), Buffer.alloc(0));
    const lidos = await listarArquivosDoClaude(claude, projeto, 'agente', 'projeto');
    expect(Object.fromEntries(lidos.map((a) => [a.nome, a.avatar]))).toEqual({
      gideon: undefined,
      radahn: 'data:image/jpeg;base64,/9j/4A==',
      rennala: undefined,
      'sem-foto': undefined,
    });
  });

  it('apagar o que não existe é NAO_ENCONTRADO', async () => {
    expect(await apagarArquivoDoClaude(claude, projeto, 'agente', 'ninguem')).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
  });

  it('.claude do projeto que aponta para fora: não lista, não grava, não apaga', async () => {
    const fora = join(base, 'fora');
    mkdirSync(join(fora, 'agents'), { recursive: true });
    writeFileSync(join(fora, 'agents', 'segredo.md'), 'segredo');
    criarJuncao(claude, fora);
    expect(await listarArquivosDoClaude(claude, projeto, 'agente', 'projeto')).toEqual([]);
    expect(await gravarArquivoDoClaude(claude, projeto, 'agente', 'novo', 'x')).toMatchObject({ ok: false, erro: { codigo: 'FORA_DO_PROJETO' } });
    expect(existsSync(join(fora, 'agents', 'novo.md'))).toBe(false);
    expect(await apagarArquivoDoClaude(claude, projeto, 'agente', 'segredo')).toMatchObject({ ok: false, erro: { codigo: 'FORA_DO_PROJETO' } });
    expect(existsSync(join(fora, 'agents', 'segredo.md'))).toBe(true);
  });

  it('na pasta global (sem limite) grava normalmente', async () => {
    const global = join(base, 'home', '.claude');
    expect(await gravarArquivoDoClaude(global, null, 'agente', 'ragnar', 'r')).toEqual({ ok: true, valor: null });
    expect(await listarArquivosDoClaude(global, null, 'agente', 'global')).toEqual([{ escopo: 'global', nome: 'ragnar', texto: 'r' }]);
  });
});

describe('skills', () => {
  it('grava em <nome>/SKILL.md e lista pelas pastas', async () => {
    expect(await gravarArquivoDoClaude(claude, projeto, 'skill', 'testar-fluxo', '---\nname: testar-fluxo\n---')).toEqual({ ok: true, valor: null });
    expect(readFileSync(join(claude, 'skills', 'testar-fluxo', 'SKILL.md'), 'utf8')).toBe('---\nname: testar-fluxo\n---');
    mkdirSync(join(claude, 'skills', 'sem-skill-md'));
    expect((await listarArquivosDoClaude(claude, projeto, 'skill', 'projeto')).map((s) => s.nome)).toEqual(['testar-fluxo']);
  });

  it('apagar tira o SKILL.md e só remove a pasta se ficar vazia', async () => {
    await gravarArquivoDoClaude(claude, projeto, 'skill', 'vazia', 'a');
    await gravarArquivoDoClaude(claude, projeto, 'skill', 'com-script', 'b');
    writeFileSync(join(claude, 'skills', 'com-script', 'rodar.sh'), 'echo');
    expect((await apagarArquivoDoClaude(claude, projeto, 'skill', 'vazia')).ok).toBe(true);
    expect((await apagarArquivoDoClaude(claude, projeto, 'skill', 'com-script')).ok).toBe(true);
    expect(existsSync(join(claude, 'skills', 'vazia'))).toBe(false);
    expect(existsSync(join(claude, 'skills', 'com-script', 'rodar.sh'))).toBe(true);
    expect(existsSync(join(claude, 'skills', 'com-script', 'SKILL.md'))).toBe(false);
  });
});
