import { describe, expect, it } from 'vitest';
import { criarReservaDaBarra, focoAoTrocarDeProjeto, focoQuandoSomeOElemento, pedidoAoAbrir } from './precedencia';

// D-135: quem decide o foco quando duas regras valem ao mesmo tempo (R-06.9, R-06.13, D-104, D-134 (4)).

const base = { ativoId: 'b', focoPostoPelaBarra: false, lembrado: null, lembrados: {}, ladosNaTela: ['editor' as const], arvoreNaTela: true };

describe('focoAoTrocarDeProjeto', () => {
  it('a barra já pôs o foco no ícone do novo ativo (o ícone de origem do menu saiu): a barra vence e nada muda', () => {
    expect(focoAoTrocarDeProjeto({ ...base, focoPostoPelaBarra: true, lembrado: { regiao: 'arvore', elemento: 'item:a.txt' } })).toBeNull();
  });

  it('trocar de projeto volta à região e ao elemento em que ele estava (R-06.9)', () => {
    expect(focoAoTrocarDeProjeto({ ...base, lembrado: { regiao: 'arvore', elemento: 'item:a.txt' } })).toEqual({ regiao: 'arvore', elemento: 'item:a.txt' });
  });

  it('sem região lembrada, não pede nada', () => {
    expect(focoAoTrocarDeProjeto(base)).toBeNull();
  });

  it('destino escondido (lado fora da tela ou árvore escondida) vai à visão na tela, no elemento lembrado dela', () => {
    expect(focoAoTrocarDeProjeto({ ...base, lembrado: { regiao: 'terminal', elemento: null }, lembrados: { editor: 'editor' } })).toEqual({ regiao: 'editor', elemento: 'editor' });
    expect(focoAoTrocarDeProjeto({ ...base, arvoreNaTela: false, lembrado: { regiao: 'arvore', elemento: 'item:x' }, ladosNaTela: ['terminal'] })).toEqual({ regiao: 'terminal', elemento: null });
  });
});

describe('focoQuandoSomeOElemento', () => {
  it('o projeto ativo ficou indisponível com o foco na árvore ou nas visões: vai à área do indisponível', () => {
    expect(focoQuandoSomeOElemento({ estado: 'indisponivel', arvoreNaTela: false, ladosNaTela: ['editor'], lembrados: {} })).toEqual({ regiao: 'editor', elemento: null });
  });

  it('saiu do indisponível (tentar de novo, localizar) com o foco na área: vai à árvore, no item lembrado', () => {
    expect(focoQuandoSomeOElemento({ estado: 'disponivel', arvoreNaTela: true, ladosNaTela: ['editor'], lembrados: { arvore: 'item:b' } })).toEqual({ regiao: 'arvore', elemento: 'item:b' });
    expect(focoQuandoSomeOElemento({ estado: 'verificando', arvoreNaTela: true, ladosNaTela: ['editor'], lembrados: {} })).toEqual({ regiao: 'arvore', elemento: null });
  });

  it('com a árvore escondida, vai à visão na tela', () => {
    expect(focoQuandoSomeOElemento({ estado: 'disponivel', arvoreNaTela: false, ladosNaTela: ['terminal'], lembrados: { terminal: 't' } })).toEqual({ regiao: 'terminal', elemento: 't' });
  });
});

describe('pedidoAoAbrir', () => {
  it('abrir projeto foca a árvore (R-06.9); escondida, a visão na tela', () => {
    expect(pedidoAoAbrir({ arvore: 'item:a' })).toEqual({
      regiao: 'arvore',
      elemento: 'item:a',
      senao: [
        { regiao: 'editor', elemento: null },
        { regiao: 'terminal', elemento: null },
      ],
    });
    expect(pedidoAoAbrir({}).elemento).toBeNull();
  });
});

describe('criarReservaDaBarra', () => {
  it('vale uma vez, só para o projeto em que a barra pôs o foco', () => {
    let agora = 0;
    const reserva = criarReservaDaBarra(() => agora);
    reserva.registrar('b');
    agora = 10;
    expect(reserva.consumir('a')).toBe(false);
    reserva.registrar('b');
    expect(reserva.consumir('b')).toBe(true);
    expect(reserva.consumir('b')).toBe(false);
  });

  it('vencida (mais de 1 s), não vale: uma troca bem depois volta à região lembrada', () => {
    let agora = 0;
    const reserva = criarReservaDaBarra(() => agora);
    reserva.registrar('b');
    agora = 1_001;
    expect(reserva.consumir('b')).toBe(false);
  });

  it('sem ativo (último fechado), não registra nada', () => {
    const reserva = criarReservaDaBarra(() => 0);
    reserva.registrar(null);
    expect(reserva.consumir('b')).toBe(false);
  });
});
