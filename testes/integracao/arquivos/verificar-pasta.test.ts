// Conferência de existência de uma pasta de projeto (o que a sonda roda): pastas reais numa área temporária.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { chaveCanonica, normalizarParaExibicao } from '../../../src/principal/arquivos/canonico';
import { verificarPasta } from '../../../src/principal/arquivos/verificar-pasta';
import { pastaTemporaria } from '../../apoio/temporaria';

const ICACLS = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'icacls.exe');
const WHOAMI = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'whoami.exe');

const area = pastaTemporaria('mimic-verificar-pasta-');
afterAll(() => rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }));

/** SID do usuário atual (a regra de negação vai por SID, sem depender do nome traduzido da conta). */
function sidAtual(): string {
  const linha = execFileSync(WHOAMI, ['/user', '/fo', 'csv', '/nh'], { encoding: 'utf8', windowsHide: true }).trim();
  const sid = linha.split(',').at(-1)?.replace(/"/g, '');
  if (!sid?.startsWith('S-')) throw new Error('SID do usuário não encontrado');
  return sid;
}

describe('verificarPasta', () => {
  it('pasta existente: disponível, com a chave de chaveCanonica e a forma de exibição', async () => {
    const pasta = join(area, 'Existe Com Espaço');
    mkdirSync(pasta);
    writeFileSync(join(pasta, 'a.txt'), 'a');
    const resultado = await verificarPasta(pasta);
    expect(resultado).toEqual({ estado: 'disponivel', chave: await chaveCanonica(pasta), exibicao: normalizarParaExibicao(pasta), real: pasta });
  });

  it('pedida em minúsculas: a chave é sem caixa e o caminho real preserva a caixa gravada em disco', async () => {
    const pasta = join(area, 'Caixa Mista');
    mkdirSync(pasta);
    const resultado = await verificarPasta(pasta.toLowerCase());
    expect(resultado).toMatchObject({ estado: 'disponivel', chave: pasta.toLowerCase(), real: pasta });
  });

  it('pasta vazia também é disponível', async () => {
    const pasta = join(area, 'vazia');
    mkdirSync(pasta);
    expect((await verificarPasta(pasta)).estado).toBe('disponivel');
  });

  it('pasta apagada: indisponível com NAO_ENCONTRADO', async () => {
    const pasta = join(area, 'apagada');
    mkdirSync(pasta);
    rmSync(pasta, { recursive: true });
    expect(await verificarPasta(pasta)).toEqual({ estado: 'indisponivel', codigo: 'NAO_ENCONTRADO' });
  });

  it('pasta trocada por arquivo: indisponível com NAO_ENCONTRADO', async () => {
    const pasta = join(area, 'virou-arquivo');
    mkdirSync(pasta);
    rmSync(pasta, { recursive: true });
    writeFileSync(pasta, 'agora sou arquivo');
    expect(await verificarPasta(pasta)).toEqual({ estado: 'indisponivel', codigo: 'NAO_ENCONTRADO' });
  });

  it('pasta com leitura negada por icacls: indisponível com ACESSO_NEGADO', async () => {
    const pasta = join(area, 'negada');
    mkdirSync(pasta);
    writeFileSync(join(pasta, 'dentro.txt'), 'x');
    const regra = `*${sidAtual()}:(RD)`;
    execFileSync(ICACLS, [pasta, '/deny', regra], { windowsHide: true, stdio: 'ignore' });
    try {
      expect(await verificarPasta(pasta)).toEqual({ estado: 'indisponivel', codigo: 'ACESSO_NEGADO' });
    } finally {
      execFileSync(ICACLS, [pasta, '/remove:d', `*${sidAtual()}`], { windowsHide: true, stdio: 'ignore' });
    }
  });
});
