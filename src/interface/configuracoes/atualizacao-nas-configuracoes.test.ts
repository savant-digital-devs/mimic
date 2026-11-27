import { describe, expect, it } from 'vitest';
import type { EstadoDaAtualizacao } from '../../compartilhado/canais-atualizacao';
import { descreverAtualizacao } from './atualizacao-nas-configuracoes';

const estado = (parcial: Partial<EstadoDaAtualizacao>): EstadoDaAtualizacao => ({ fase: 'em-dia', atual: '0.18.0-alpha.5', nova: null, tamanho: null, mensagem: null, ...parcial });

describe('descreverAtualizacao (D-288)', () => {
  it('mostra a versão do lançamento quando o build saiu de um', () => {
    expect(descreverAtualizacao(estado({}), '0.1.0').versao).toBe('0.18.0-alpha.5');
  });

  it('sem lançamento, mostra a versão do pacote e diz que é build local', () => {
    expect(descreverAtualizacao(estado({ atual: null }), '0.1.0').versao).toBe('0.1.0 (build local, fora dos lançamentos)');
  });

  it('em dia: só oferece procurar', () => {
    const d = descreverAtualizacao(estado({}), '0.1.0');
    expect(d.principal).toBeNull();
    expect(d.podeProcurar).toBe(true);
  });

  it('versão disponível: oferece baixar e instalar, com o tamanho', () => {
    const d = descreverAtualizacao(estado({ fase: 'disponivel', nova: '0.18.0-alpha.6', tamanho: 216_876_884 }), '0.1.0');
    expect(d.situacao).toBe('Versão 0.18.0-alpha.6 disponível (207 MB).');
    expect(d.principal).toEqual({ acao: 'baixar', rotulo: 'Baixar e instalar 0.18.0-alpha.6' });
  });

  it('baixando, instalando e procurando: não deixa procurar de novo', () => {
    for (const fase of ['baixando', 'instalando', 'verificando', 'desligada'] as const) {
      expect(descreverAtualizacao(estado({ fase, nova: '0.18.0-alpha.6' }), '0.1.0').podeProcurar).toBe(false);
    }
  });

  it('pronta: oferece reiniciar', () => {
    expect(descreverAtualizacao(estado({ fase: 'pronta', nova: '0.18.0-alpha.6' }), '0.1.0').principal).toEqual({ acao: 'reiniciar', rotulo: 'Reiniciar agora' });
  });

  it('falhou com versão escolhida: oferece tentar de novo e mostra o motivo', () => {
    const d = descreverAtualizacao(estado({ fase: 'falhou', nova: '0.18.0-alpha.6', mensagem: 'O download não terminou. Tente de novo.' }), '0.1.0');
    expect(d.situacao).toBe('O download não terminou. Tente de novo.');
    expect(d.principal?.acao).toBe('baixar');
  });

  it('sem acesso: diz o que fazer', () => {
    expect(descreverAtualizacao(estado({ fase: 'sem-acesso' }), '0.1.0').situacao).toContain('tela Contas');
  });

  it('antes da primeira resposta: consultando, sem botões', () => {
    const d = descreverAtualizacao(null, null);
    expect(d).toEqual({ versao: '…', situacao: 'Consultando…', principal: null, podeProcurar: false });
  });
});
