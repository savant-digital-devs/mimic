import { describe, expect, it } from 'vitest';
import { motivoDe } from '../../compartilhado/erros';
import { LOCALIZAR_PASTA, REMOVER_DA_LISTA, TENTAR_DE_NOVO } from '../../compartilhado/textos';
import { conteudoDoIndisponivel } from './indisponivel';

// R-01.11 e CA-01.5: a área principal do projeto ativo indisponível (plano 03, tarefa 14).

describe('conteudoDoIndisponivel', () => {
  it('a mensagem é "A pasta <caminho> não está disponível: <motivo>", com o motivo que o principal publicou', () => {
    const conteudo = conteudoDoIndisponivel({ caminho: 'C:\\projetos\\loja', motivo: motivoDe('NAO_ENCONTRADO') });
    expect(conteudo.mensagem).toBe('A pasta C:\\projetos\\loja não está disponível: arquivo não encontrado');
  });

  it('tempo esgotado e acesso negado vêm no mesmo modelo', () => {
    expect(conteudoDoIndisponivel({ caminho: '\\\\srv\\x', motivo: motivoDe('TEMPO_ESGOTADO') }).mensagem).toBe('A pasta \\\\srv\\x não está disponível: tempo esgotado');
    expect(conteudoDoIndisponivel({ caminho: 'D:\\a', motivo: motivoDe('ACESSO_NEGADO') }).mensagem).toBe('A pasta D:\\a não está disponível: acesso negado');
  });

  it('sem motivo publicado, o motivo é "erro inesperado (detalhe no log)" (a lista da spec, nunca vazio)', () => {
    expect(conteudoDoIndisponivel({ caminho: 'D:\\a', motivo: null }).mensagem).toBe('A pasta D:\\a não está disponível: erro inesperado (detalhe no log)');
  });

  it('as três ações, nesta ordem, com "Tentar de novo" como a principal (mockup) e o foco inicial', () => {
    const { acoes } = conteudoDoIndisponivel({ caminho: 'C:\\x', motivo: motivoDe('NAO_ENCONTRADO') });
    expect(acoes.map((a) => a.rotulo)).toEqual([TENTAR_DE_NOVO, LOCALIZAR_PASTA, REMOVER_DA_LISTA]);
    expect(acoes.map((a) => a.acao)).toEqual(['tentar', 'localizar', 'remover']);
    expect(acoes.filter((a) => a.principal).map((a) => a.acao)).toEqual(['tentar']);
  });

  it('os rótulos são os da spec (R-01.11)', () => {
    expect(TENTAR_DE_NOVO).toBe('Tentar de novo');
    expect(LOCALIZAR_PASTA).toBe('Localizar pasta');
    expect(REMOVER_DA_LISTA).toBe('Remover da lista');
  });

  it('o caminho e o motivo são texto: nada é interpretado', () => {
    const { mensagem } = conteudoDoIndisponivel({ caminho: 'C:\\<img src=x onerror=alert(1)>', motivo: motivoDe('NAO_ENCONTRADO') });
    expect(mensagem).toContain('<img src=x onerror=alert(1)>');
  });
});
