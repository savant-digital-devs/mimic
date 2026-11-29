import { describe, expect, it } from 'vitest';
import type { AvisoNaLista, VisaoDasNotificacoes } from '../../compartilhado/notificacoes';
import { rotuloDoSino, seloDoSino } from '../../compartilhado/textos';
import { avisoInicial, contagemDoAviso, horaDoLimite, rotuloDoAviso, tempoDoAviso, textoDoErro } from './formatar';

const MIN = 60_000;
const H = 60 * MIN;

describe('formatar', () => {
  it('formatar: os cinco tempos e as contagens com plural e " e "', () => {
    const agora = new Date(2026, 10, 28, 15, 30).getTime();
    expect(tempoDoAviso(agora - 30_000, agora)).toBe('agora');
    expect(tempoDoAviso(agora + 5_000, agora)).toBe('agora');
    expect(tempoDoAviso(agora - 5 * MIN, agora)).toBe('há 5 min');
    expect(tempoDoAviso(agora - 59 * MIN, agora)).toBe('há 59 min');
    expect(tempoDoAviso(agora - 3 * H, agora)).toBe('há 3 h');
    expect(tempoDoAviso(new Date(2026, 10, 27, 23, 0).getTime(), agora)).toBe('ontem');
    expect(tempoDoAviso(new Date(2026, 10, 3, 9, 0).getTime(), agora)).toBe('03/11');

    // Só com mais de um evento; da maior contagem para a menor, empate pela decisão 8; " e " no último (CA-18.6, CA-18.22).
    expect(contagemDoAviso({ comentario: 1 })).toBeNull();
    expect(contagemDoAviso({})).toBeNull();
    expect(contagemDoAviso({ comentario: 3 })).toBe('3 comentários');
    expect(contagemDoAviso({ comentario: 3, aprovacao: 1 })).toBe('3 comentários e 1 aprovação');
    expect(contagemDoAviso({ comentario: 1, aprovacao: 2 })).toBe('2 aprovações e 1 comentário');
    expect(contagemDoAviso({ comentario: 2, aprovacao: 2 })).toBe('2 aprovações e 2 comentários');
    expect(contagemDoAviso({ 'pedido-de-review': 2, 'mudancas-pedidas': 1, resposta: 1, comentario: 2 })).toBe('2 pedidos de review, 2 comentários, 1 pedido de mudanças e 1 resposta');
    expect(contagemDoAviso({ 'pedido-de-review': 1, resposta: 3 })).toBe('3 respostas e 1 pedido de review');
    expect(contagemDoAviso({ 'mudancas-pedidas': 2 })).toBe('2 pedidos de mudanças');
    // Tipos sem contagem própria (verificações, mesclada, fechada) não entram.
    expect(contagemDoAviso({ 'verificacao-passou': 1, comentario: 1 })).toBe('1 comentário');
    expect(contagemDoAviso({ 'verificacao-passou': 2 })).toBeNull();
  });

  it('CA-18.15: selo 99+ com 120 não lidos; rótulo do sino com o número', () => {
    expect(seloDoSino(120)).toBe('99+');
    expect(seloDoSino(100)).toBe('99+');
    expect(seloDoSino(99)).toBe('99');
    expect(seloDoSino(1)).toBe('1');
    expect(rotuloDoSino(120)).toBe('Notificações, 120 não lidas');
    expect(rotuloDoSino(1)).toBe('Notificações, 1 não lidas');
  });

  it('rótulos dos avisos e textos dos erros da conta', () => {
    const base: AvisoNaLista = { id: 'a', tipo: 'comentario', contagens: {}, projeto: null, repositorio: 'acme/app', pr: 3, versao: null, quando: 0, lido: false };
    expect(rotuloDoAviso({ ...base, tipo: 'pedido-de-review' })).toBe('Pedido de review');
    expect(rotuloDoAviso({ ...base, tipo: 'verificacao-falhou' })).toBe('Verificações com falha');
    expect(rotuloDoAviso({ ...base, tipo: 'agente' })).toBe('Agente aguardando');
    expect(rotuloDoAviso({ ...base, tipo: 'versao' })).toBe('Versão nova do Mimic');

    const ate = new Date(2026, 10, 28, 9, 5).getTime();
    expect(horaDoLimite(ate)).toBe('09:05');
    expect(textoDoErro({ chave: 'conta-1', codigo: 'sem-gh', login: null, perfil: null, ate: null })).toBe('GitHub: gh não encontrado');
    expect(textoDoErro({ chave: 'conta-1', codigo: 'sem-login', login: null, perfil: 'trabalho', ate: null })).toBe('GitHub: sem login no perfil trabalho');
    expect(textoDoErro({ chave: 'conta-1', codigo: 'sem-login', login: null, perfil: null, ate: null })).toBe('GitHub: sem login na conta padrão');
    expect(textoDoErro({ chave: 'conta-1', codigo: 'sem-acesso', login: 'ana', perfil: null, ate: null })).toBe('GitHub: sem acesso (ana)');
    // Sem login conhecido, nunca "sem acesso ()": o perfil, ou a conta padrão.
    expect(textoDoErro({ chave: 'conta-1', codigo: 'sem-acesso', login: null, perfil: 'trabalho', ate: null })).toBe('GitHub: sem acesso no perfil trabalho');
    expect(textoDoErro({ chave: 'conta-1', codigo: 'sem-acesso', login: null, perfil: null, ate: null })).toBe('GitHub: sem acesso na conta padrão');
    expect(textoDoErro({ chave: 'conta-1', codigo: 'limite', login: 'ana', perfil: null, ate })).toBe('GitHub: limite de pedidos; volta às 09:05');
    expect(textoDoErro({ chave: 'conta-1', codigo: 'limite', login: 'ana', perfil: null, ate: null })).toBe('GitHub: limite de pedidos');
  });

  it('CA-18.19: a lista abre no primeiro não lido; sem não lido, no primeiro aviso; vazia, em nenhum', () => {
    const aviso = (id: string, lido: boolean): AvisoNaLista => ({ id, tipo: 'versao', contagens: {}, projeto: null, repositorio: null, pr: null, versao: '1.0.0', quando: 0, lido });
    const visao = (grupos: AvisoNaLista[][]): VisaoDasNotificacoes => ({
      naoLidos: 0,
      buscando: false,
      erros: [],
      linhasDeBase: [],
      grupos: grupos.map((avisos, i) => ({ id: `g${i}`, tipo: 'mimic', rotulo: 'Mimic', avisos })),
    });
    expect(avisoInicial(visao([[aviso('a', true), aviso('b', true)], [aviso('c', false)]]))).toBe('c');
    expect(avisoInicial(visao([[aviso('a', true)], [aviso('b', true)]]))).toBe('a');
    expect(avisoInicial(visao([]))).toBeNull();
  });
});
