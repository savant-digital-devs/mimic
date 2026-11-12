import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NOME_CONFIGURACAO_DE_TESTE } from '../dados/escolher-pasta-de-dados';
import { lerConfiguracaoDeTeste } from './configuracao-de-teste';

describe('configuração de teste ao lado do executável', () => {
  let pasta = '';
  beforeEach(() => {
    pasta = mkdtempSync(join(tmpdir(), 'mimic-config-teste-'));
  });
  afterEach(() => {
    rmSync(pasta, { recursive: true, force: true });
  });

  it('sem o arquivo, devolve undefined', () => {
    expect(lerConfiguracaoDeTeste(pasta)).toBeUndefined();
  });

  it('lê a pasta de dados de um arquivo válido', () => {
    const dados = join(pasta, 'dados-do-teste');
    writeFileSync(join(pasta, NOME_CONFIGURACAO_DE_TESTE), JSON.stringify({ pastaDados: dados }));
    expect(lerConfiguracaoDeTeste(pasta)).toEqual({ pastaDados: dados });
  });

  it('arquivo presente mas inválido é erro, nunca ignorado', () => {
    const arquivo = join(pasta, NOME_CONFIGURACAO_DE_TESTE);
    writeFileSync(arquivo, JSON.stringify({ pastaDados: 'relativa' }));
    expect(() => lerConfiguracaoDeTeste(pasta)).toThrow(/absoluto/);
    writeFileSync(arquivo, JSON.stringify({ outra: 1 }));
    expect(() => lerConfiguracaoDeTeste(pasta)).toThrow(/absoluto/);
    writeFileSync(arquivo, 'isto não é json');
    expect(() => lerConfiguracaoDeTeste(pasta)).toThrow();
  });

  it('uma pasta com o nome do arquivo é recusada', () => {
    mkdirSync(join(pasta, NOME_CONFIGURACAO_DE_TESTE));
    expect(() => lerConfiguracaoDeTeste(pasta)).toThrow(/arquivo comum/);
  });

  it('só olha a pasta dada: o arquivo na pasta acima não vale', () => {
    writeFileSync(join(pasta, NOME_CONFIGURACAO_DE_TESTE), JSON.stringify({ pastaDados: join(pasta, 'x') }));
    const filha = join(pasta, 'filha');
    mkdirSync(filha);
    expect(lerConfiguracaoDeTeste(filha)).toBeUndefined();
  });
});
