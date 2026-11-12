import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { caminhoCurto, criarJuncao, montarSubst, removerSubst } from '../../../testes/apoio/disco-windows';
import { chaveCanonica, normalizarParaExibicao } from './canonico';

describe('chave canônica', () => {
  let base = '';
  let proj = '';
  let projOutro = '';
  let juncao = '';
  let unidade = '';
  let referencia = '';

  beforeAll(async () => {
    base = realpathSync.native(mkdtempSync(join(tmpdir(), 'mimic-canonico-')));
    proj = join(base, 'projeto-com-nome-longo');
    projOutro = join(base, 'projeto-com-nome-longo-outro');
    mkdirSync(join(proj, 'Sub'), { recursive: true });
    mkdirSync(projOutro);
    writeFileSync(join(proj, 'Sub', 'a.txt'), 'a');
    juncao = join(base, 'atalho-para-o-projeto');
    criarJuncao(juncao, proj);
    unidade = montarSubst(proj);
    referencia = await chaveCanonica(proj);
  });

  afterAll(() => {
    if (unidade) removerSubst(unidade);
    rmSync(base, { recursive: true, force: true });
  });

  it('a chave é o caminho real em minúsculas, sem barra final', () => {
    expect(referencia).toBe(proj.toLowerCase());
  });

  it.each([
    ['caixa toda maiúscula', () => proj.toUpperCase()],
    ['caixa toda minúscula', () => proj.toLowerCase()],
    ['barra normal', () => proj.replaceAll('\\', '/')],
    ['barra final', () => `${proj}\\`],
    ['barra normal final', () => `${proj.replaceAll('\\', '/')}/`],
    // Montado por texto: com path.join o ".." seria normalizado antes de chegar à função.
    ['a\\..\\a (o .. chega à função)', () => `${proj}\\Sub\\..\\Sub\\..`],
    ['prefixo \\\\?\\', () => `\\\\?\\${proj}`],
    ['nome curto 8.3', () => caminhoCurto(proj)],
    ['junção para a mesma pasta', () => juncao],
    ['unidade subst para a mesma pasta', () => `${unidade}\\`],
  ])('%s dá a mesma chave', async (_nome, montar) => {
    expect(await chaveCanonica(montar())).toBe(referencia);
  });

  it('pasta cujo nome é prefixo de outra tem chave diferente', async () => {
    expect(await chaveCanonica(projOutro)).not.toBe(referencia);
  });

  it('caminho que não existe é recusado, não adivinhado', async () => {
    await expect(chaveCanonica(join(proj, 'nao-existe'))).rejects.toThrow();
  });
});

describe('normalizarParaExibicao', () => {
  it('troca barras, tira barra final e prefixo, e põe a letra da unidade em maiúscula', () => {
    expect(normalizarParaExibicao('c:/Pasta/Sub/')).toBe('C:\\Pasta\\Sub');
    expect(normalizarParaExibicao('\\\\?\\c:\\Pasta')).toBe('C:\\Pasta');
  });
});
