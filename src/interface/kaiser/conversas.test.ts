import { describe, expect, it, vi } from 'vitest';
import type { EventoDoKaiser } from '../../compartilhado/kaiser/contrato';
import { aplicarEvento, AVISO_RESTRITO, AVISO_SEM_CLAUDE, criarConversas, larguraNaFaixa, type Mensagem, type PortaDoKaiser } from './conversas';

// D-264: a conversa na interface junta os eventos do principal na última mensagem do Kaiser.

const vazia: Mensagem = { id: 1, autor: 'kaiser', blocos: [], estado: 'escrevendo' };

describe('aplicarEvento', () => {
  it('junta pedaços de texto seguidos e separa os passos', () => {
    let m = aplicarEvento(vazia, { conversaId: 'c', tipo: 'texto', texto: 'Ol' });
    m = aplicarEvento(m, { conversaId: 'c', tipo: 'texto', texto: 'á' });
    m = aplicarEvento(m, { conversaId: 'c', tipo: 'ferramenta', nome: 'Read', resumo: 'a.ts' });
    m = aplicarEvento(m, { conversaId: 'c', tipo: 'texto', texto: 'Pronto' });
    expect(m.blocos).toEqual([
      { tipo: 'texto', texto: 'Olá' },
      { tipo: 'ferramenta', nome: 'Read', resumo: 'a.ts' },
      { tipo: 'texto', texto: 'Pronto' },
    ]);
  });

  it('fim, interrompido e erro', () => {
    expect(aplicarEvento(vazia, { conversaId: 'c', tipo: 'fim', duracaoMs: 10 })).toMatchObject({ estado: 'pronta', duracaoMs: 10 });
    expect(aplicarEvento(vazia, { conversaId: 'c', tipo: 'erro', motivo: 'interrompido', detalhe: '' }).estado).toBe('interrompida');
    expect(aplicarEvento(vazia, { conversaId: 'c', tipo: 'erro', motivo: 'claude-nao-encontrado', detalhe: '' }).erro).toBe(AVISO_SEM_CLAUDE);
  });
});

function porta(resposta: Awaited<ReturnType<PortaDoKaiser['enviar']>>) {
  let ouvinte: (e: EventoDoKaiser) => void = () => undefined;
  const p: PortaDoKaiser = {
    enviar: vi.fn(() => Promise.resolve(resposta)),
    parar: vi.fn(() => Promise.resolve(null)),
    aoEvento: (o) => {
      ouvinte = o;
      return () => undefined;
    },
  };
  return { p, emitir: (e: EventoDoKaiser) => ouvinte(e) };
}

describe('criarConversas', () => {
  it('manda a pergunta com o alvo e mostra a resposta chegando', async () => {
    const { p, emitir } = porta({ ok: true, valor: { estado: 'iniciado' } });
    const conversas = criarConversas(p);
    await conversas.enviar('proj', 'Explique', { projetoId: 'proj', relativo: 'src\\a.ts' });
    const conversa = conversas.de('proj');
    expect(p.enviar).toHaveBeenCalledWith({ projetoId: 'proj', conversaId: conversa.id, texto: 'Sobre @src/a.ts: Explique' });
    expect(conversa.mensagens[0]).toMatchObject({ autor: 'voce', anexo: 'src/a.ts' });
    expect(conversa.rodando).toBe(true);

    emitir({ conversaId: conversa.id, tipo: 'texto', texto: 'É um serviço.' });
    emitir({ conversaId: conversa.id, tipo: 'fim', duracaoMs: 5 });
    const depois = conversas.de('proj');
    expect(depois.rodando).toBe(false);
    expect(depois.mensagens[1]).toMatchObject({ autor: 'kaiser', estado: 'pronta', blocos: [{ tipo: 'texto', texto: 'É um serviço.' }] });
  });

  it('pasta não confiável vira o aviso, e a conversa fica livre', async () => {
    const { p } = porta({ ok: false, erro: { codigo: 'ACESSO_NEGADO', mensagem: 'x' } });
    const conversas = criarConversas(p);
    await conversas.enviar('proj', 'oi');
    expect(conversas.de('proj').mensagens[1]).toMatchObject({ estado: 'erro', erro: AVISO_RESTRITO });
    expect(conversas.de('proj').rodando).toBe(false);
  });

  it('não manda pergunta vazia; conversa nova troca o id', async () => {
    const { p } = porta({ ok: true, valor: { estado: 'iniciado' } });
    const conversas = criarConversas(p);
    await conversas.enviar('proj', '   ');
    expect(p.enviar).not.toHaveBeenCalled();
    const antes = conversas.de('proj').id;
    conversas.nova('proj');
    expect(conversas.de('proj').id).not.toBe(antes);
  });
});

describe('larguraNaFaixa', () => {
  it('prende entre 320 e o máximo', () => {
    expect(larguraNaFaixa(100)).toBe(320);
    expect(larguraNaFaixa(5000)).toBe(760);
    expect(larguraNaFaixa(500, 400)).toBe(400);
  });
});
