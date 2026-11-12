import { describe, expect, it } from 'vitest';
import { CODIGOS_DE_ERRO, falha, motivoDe, ok, type CodigoErro } from './erros';

// Lista de motivos da spec (docs/produto/spec.md, "<motivo>"), na ordem em que a spec a escreve.
const MOTIVOS_DA_SPEC = [
  ['ACESSO_NEGADO', 'acesso negado'],
  ['NAO_ENCONTRADO', 'arquivo não encontrado'],
  ['EM_USO', 'arquivo em uso por outro programa'],
  ['DISCO_CHEIO', 'disco cheio'],
  ['CAMINHO_LONGO', 'caminho longo demais'],
  ['UNIDADE_INDISPONIVEL', 'unidade indisponível'],
  ['FORA_DO_PROJETO', 'fora das pastas do projeto'],
  ['TEMPO_ESGOTADO', 'tempo esgotado'],
  ['INESPERADO', 'erro inesperado (detalhe no log)'],
] as const;

describe('motivoDe', () => {
  it.each(MOTIVOS_DA_SPEC)('%s vira "%s"', (codigo, texto) => {
    expect(motivoDe(codigo)).toBe(texto);
  });

  it('ENTRADA_INVALIDA aparece como erro inesperado (detalhe no log)', () => {
    expect(motivoDe('ENTRADA_INVALIDA')).toBe('erro inesperado (detalhe no log)');
  });

  it('CONFLITO_DISCO nunca vira motivo: é estado de aba', () => {
    expect(() => motivoDe('CONFLITO_DISCO' as never)).toThrow();
  });

  it('todo código, exceto CONFLITO_DISCO, tem motivo', () => {
    const codigos: readonly CodigoErro[] = CODIGOS_DE_ERRO;
    expect(codigos).toHaveLength(11);
    for (const codigo of codigos.filter((c) => c !== 'CONFLITO_DISCO')) {
      expect(motivoDe(codigo as Exclude<CodigoErro, 'CONFLITO_DISCO'>)).not.toBe('');
    }
  });
});

describe('Resultado', () => {
  it('ok carrega o valor', () => {
    expect(ok(3)).toEqual({ ok: true, valor: 3 });
  });

  it('falha carrega código e mensagem; sem mensagem usa a padrão do código, em pt-BR', () => {
    expect(falha('NAO_ENCONTRADO', 'nada aqui')).toEqual({ ok: false, erro: { codigo: 'NAO_ENCONTRADO', mensagem: 'nada aqui' } });
    const padrao = falha('DISCO_CHEIO');
    expect(padrao.ok).toBe(false);
    if (!padrao.ok) expect(padrao.erro.mensagem).not.toBe('');
  });
});
