import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { pastaTemporaria } from '../../../testes/apoio/temporaria';
import { ARQUIVO_DO_GITHUB_DOS_PROJETOS, lerContasDaD281 } from './github-dos-projetos-legado';

// R-17.19: a migração lê as contas da D-281 só para pré-escolher o perfil; o arquivo fica no disco, intacto.

describe('lerContasDaD281', () => {
  const pasta = pastaTemporaria('mimic-d281-');
  afterAll(() => rmSync(pasta, { recursive: true, force: true }));
  const arquivo = join(pasta, ARQUIVO_DO_GITHUB_DOS_PROJETOS);

  it('devolve os logins válidos dos projetos pedidos, sem mexer no arquivo; ausente, quebrado ou estranho vale vazio', () => {
    expect(lerContasDaD281(pasta, ['a'])).toEqual([]);
    const texto = JSON.stringify({ projetos: { a: 'eduardo-savant', b: 'Eduardo-Savant', c: '--hostil', fora: 'outra', __proto__: 'x' } });
    writeFileSync(arquivo, texto);
    expect(lerContasDaD281(pasta, ['a', 'b', 'c', 'sem-conta', '__proto__'])).toEqual(['eduardo-savant', 'Eduardo-Savant']);
    expect(readFileSync(arquivo, 'utf8')).toBe(texto);
    writeFileSync(arquivo, '{ quebrado');
    expect(lerContasDaD281(pasta, ['a'])).toEqual([]);
    writeFileSync(arquivo, JSON.stringify({ projetos: null }));
    expect(lerContasDaD281(pasta, ['a'])).toEqual([]);
  });
});
