import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { escolherPastaDeDados, type EntradaPastaDeDados } from './escolher-pasta-de-dados';

const APPDATA = join('C:', 'Users', 'x', 'AppData', 'Roaming');
const DO_AMBIENTE = join('C:', 'temp', 'ambiente');
const DO_ARQUIVO = join('C:', 'temp', 'arquivo');

function entrada(extra: Partial<EntradaPastaDeDados>): EntradaPastaDeDados {
  return { teste: false, desenvolvimento: false, env: {}, configuracaoDeTeste: undefined, appData: APPDATA, ...extra };
}

describe('pasta de dados por artefato', () => {
  it('uso diário ignora MIMIC_PASTA_DADOS', () => {
    expect(escolherPastaDeDados(entrada({ env: { MIMIC_PASTA_DADOS: DO_AMBIENTE } }))).toBeUndefined();
  });

  it('uso diário aceita a pasta do arquivo de configuração e ainda ignora a variável', () => {
    const resultado = escolherPastaDeDados(
      entrada({ env: { MIMIC_PASTA_DADOS: DO_AMBIENTE }, configuracaoDeTeste: { pastaDados: DO_ARQUIVO } }),
    );
    expect(resultado).toBe(DO_ARQUIVO);
  });

  it('artefato de teste aceita a variável, que vale mais que o arquivo', () => {
    const base = { teste: true, configuracaoDeTeste: { pastaDados: DO_ARQUIVO } };
    expect(escolherPastaDeDados(entrada({ ...base, env: { MIMIC_PASTA_DADOS: DO_AMBIENTE } }))).toBe(DO_AMBIENTE);
    expect(escolherPastaDeDados(entrada({ ...base, env: {} }))).toBe(DO_ARQUIVO);
  });

  it('desenvolvimento usa a variável ou a pasta Mimic-dev do AppData, nunca o arquivo', () => {
    const base = { desenvolvimento: true, configuracaoDeTeste: { pastaDados: DO_ARQUIVO } };
    expect(escolherPastaDeDados(entrada({ ...base, env: { MIMIC_PASTA_DADOS: DO_AMBIENTE } }))).toBe(DO_AMBIENTE);
    expect(escolherPastaDeDados(entrada({ ...base, env: {} }))).toBe(join(APPDATA, 'Mimic-dev'));
  });

  it('variável vazia conta como ausente', () => {
    expect(escolherPastaDeDados(entrada({ teste: true, env: { MIMIC_PASTA_DADOS: '' } }))).toBeUndefined();
  });
});
