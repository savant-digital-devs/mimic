import { afterEach, describe, expect, it, vi } from 'vitest';
import { RESPOSTA_DE_EXEMPLO, descreverResposta, notificacoesDeRevisao, tocarAviso } from './NotificacaoDeRevisao';

describe('notificações de revisão', () => {
  afterEach(() => notificacoesDeRevisao.fechar());

  it('descreve a resposta de exemplo e o singular', () => {
    expect(descreverResposta(RESPOSTA_DE_EXEMPLO)).toBe('Rollo respondeu 3 comentários da sua revisão na PR 482');
    expect(descreverResposta({ ...RESPOSTA_DE_EXEMPLO, quantidade: 1 })).toBe('Rollo respondeu 1 comentário da sua revisão na PR 482');
  });

  it('mostrar e fechar avisam quem assinou, uma vez por mudança', () => {
    const ouvinte = vi.fn();
    const cancelar = notificacoesDeRevisao.assinar(ouvinte);
    notificacoesDeRevisao.mostrar(RESPOSTA_DE_EXEMPLO, { comSom: false });
    expect(notificacoesDeRevisao.obter()).toMatchObject({ autor: 'Rollo', pr: 482 });
    notificacoesDeRevisao.fechar();
    notificacoesDeRevisao.fechar();
    expect(notificacoesDeRevisao.obter()).toBeNull();
    expect(ouvinte).toHaveBeenCalledTimes(2);
    cancelar();
    notificacoesDeRevisao.mostrar(RESPOSTA_DE_EXEMPLO, { comSom: false });
    expect(ouvinte).toHaveBeenCalledTimes(2);
  });

  it('cada aviso novo ganha um id diferente', () => {
    notificacoesDeRevisao.mostrar(RESPOSTA_DE_EXEMPLO, { comSom: false });
    const primeiro = notificacoesDeRevisao.obter()?.id;
    notificacoesDeRevisao.mostrar(RESPOSTA_DE_EXEMPLO, { comSom: false });
    expect(notificacoesDeRevisao.obter()?.id).not.toBe(primeiro);
  });

  it('tocarAviso não lança quando o ambiente não tem áudio', () => {
    expect(() => tocarAviso()).not.toThrow();
  });
});
