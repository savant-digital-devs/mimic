import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarLog, type EventoDeLog } from './log';

let pasta: string;
beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), 'mimic-log-'));
});
afterEach(() => rmSync(pasta, { recursive: true, force: true }));

const linhas = (arquivo = 'mimic.log'): Record<string, unknown>[] =>
  readFileSync(join(pasta, 'logs', arquivo), 'utf8').split('\n').filter((l) => l !== '').map((l) => JSON.parse(l) as Record<string, unknown>);

describe('log local', () => {
  it('cada linha é JSON com `quando` em UTC ISO 8601', () => {
    const log = criarLog(pasta);
    log.registrar({ nivel: 'info', origem: 'teste', codigo: 'a.b', dados: { canal: 'app.versao', duracaoMs: 3 } });
    log.registrar({ nivel: 'aviso', origem: 'teste', codigo: 'c' });
    const l = linhas();
    expect(l).toHaveLength(2);
    for (const linha of l) expect(linha.quando).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(l[0]).toMatchObject({ nivel: 'info', origem: 'teste', codigo: 'a.b', canal: 'app.versao', duracaoMs: 3 });
  });

  it('acima de 5 MB rotaciona e fica com no máximo 3 arquivos', () => {
    const log = criarLog(pasta);
    const texto = 'x'.repeat(300);
    const cheio = { canal: texto, operacao: texto, caminho: texto, estado: texto, versao: texto };
    // ~1,6 KB por linha: 15 mil linhas passam de 20 MB, o bastante para rotacionar mais de duas vezes.
    for (let i = 0; i < 15_000; i++) log.registrar({ nivel: 'info', origem: 'teste', codigo: 'enche', dados: cheio });
    const arquivos = readdirSync(join(pasta, 'logs')).sort();
    expect(arquivos).toEqual(['mimic.1.log', 'mimic.2.log', 'mimic.log']);
    for (const a of arquivos) expect(statSync(join(pasta, 'logs', a)).size).toBeLessThanOrEqual(5 * 1024 * 1024);
  }, 30_000);

  it('registrarErro grava só o nome e o código do erro, nunca a mensagem', () => {
    const log = criarLog(pasta);
    const erro = Object.assign(new TypeError('falhou com SEGREDO-CANARIO'), { code: 'EACCES' });
    log.registrarErro('teste', 'x.falha', erro);
    log.registrarErro('teste', 'x.outra', new Error('SEGREDO-CANARIO'));
    log.registrarErro('teste', 'x.texto', 'SEGREDO-CANARIO');
    expect(readFileSync(join(pasta, 'logs', 'mimic.log'), 'utf8')).not.toContain('SEGREDO-CANARIO');
    expect(linhas()[0]).toMatchObject({ nivel: 'erro', origem: 'teste', codigo: 'x.falha', estado: 'TypeError EACCES' });
    expect(linhas()[1]).toMatchObject({ estado: 'Error' });
  });

  it('um valor de `dados` com mais de 300 caracteres é cortado', () => {
    const log = criarLog(pasta);
    log.registrar({ nivel: 'info', origem: 'teste', codigo: 'longo', dados: { operacao: 'a'.repeat(1000) } });
    expect(String(linhas()[0]?.operacao)).toHaveLength(300);
  });

  it('uma chave fora da lista é erro de tipo (e não é gravada)', () => {
    const log = criarLog(pasta);
    // @ts-expect-error `conteudo` não é uma chave permitida de `dados`.
    const invalido: EventoDeLog = { nivel: 'info', origem: 'teste', codigo: 'x', dados: { conteudo: 'SEGREDO-CANARIO' } };
    log.registrar(invalido);
    expect(readFileSync(join(pasta, 'logs', 'mimic.log'), 'utf8')).not.toContain('SEGREDO-CANARIO');
  });

  it('uma falha de disco ao gravar não sobe', () => {
    writeFileSync(join(pasta, 'logs'), 'arquivo no lugar da pasta');
    expect(() => criarLog(pasta).registrar({ nivel: 'info', origem: 'teste', codigo: 'x' })).not.toThrow();
    expect(existsSync(join(pasta, 'logs', 'mimic.log'))).toBe(false);
  });
});
