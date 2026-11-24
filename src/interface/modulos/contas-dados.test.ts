import { describe, expect, it } from 'vitest';
import {
  agruparPorProvedor,
  CONTA_ATIVA_INICIAL,
  CONTAS,
  contaPorId,
  DIAS,
  faixaDeUso,
  filtrarPorProvedor,
  formatarCusto,
  formatarDuracao,
  formatarReinicio,
  formatarTokens,
  gerarRegistrosDeExemplo,
  limitarPercentual,
  nomeDaConta,
  ordenarPorTokens,
  percentualDoMaximo,
  PROVEDORES,
  REGISTROS_DE_EXEMPLO,
  rotuloDaJanela,
  rotuloDaSemana,
  somarPor,
  totaisPorDia,
  totalGeral,
} from './contas-dados';
import type { Registro } from './contas-dados';

describe('faixaDeUso', () => {
  it.each([
    [0, 'ok'],
    [69, 'ok'],
    [70, 'aviso'],
    [89, 'aviso'],
    [90, 'erro'],
    [100, 'erro'],
    [140, 'erro'],
    [-5, 'ok'],
    [Number.NaN, 'ok'],
  ] as const)('%s%% cai na faixa %s', (percentual, faixa) => {
    expect(faixaDeUso(percentual)).toBe(faixa);
  });

  it('limita a porcentagem entre 0 e 100 e arredonda', () => {
    expect(limitarPercentual(61.6)).toBe(62);
    expect(limitarPercentual(250)).toBe(100);
    expect(limitarPercentual(-1)).toBe(0);
  });
});

describe('formatarDuracao e formatarReinicio', () => {
  it.each([
    [0, 'menos de 1 min'],
    [0.4, 'menos de 1 min'],
    [1, '1 min'],
    [47, '47 min'],
    [60, '1 h'],
    [134, '2 h 14 min'],
    [180, '3 h'],
    [1439, '23 h 59 min'],
    [1440, '1 d'],
    [4440, '3 d 2 h'],
    [-10, 'menos de 1 min'],
  ])('%s min vira "%s"', (minutos, texto) => {
    expect(formatarDuracao(minutos)).toBe(texto);
  });

  it('monta a frase de reinício', () => {
    expect(formatarReinicio(134)).toBe('reinicia em 2 h 14 min');
    expect(formatarReinicio(0)).toBe('reinicia agora');
  });
});

describe('rótulos da conta', () => {
  it('descreve o uso da janela do provedor e do limite semanal', () => {
    const claude = CONTAS.find((c) => c.id === 'claude-1')!;
    expect(rotuloDaJanela(claude)).toBe('62% da janela de 5 h');
    expect(rotuloDaSemana(claude)).toBe('41% do limite semanal');
    expect(rotuloDaJanela(CONTAS.find((c) => c.provedor === 'gemini')!)).toBe('8% da janela de 24 h');
  });

  it('une provedor e apelido no nome da conta', () => {
    expect(nomeDaConta(CONTAS[0]!)).toBe('Claude · Conta 1');
  });
});

describe('contas de exemplo', () => {
  it('têm id único e provedor conhecido, com porcentagens entre 0 e 100', () => {
    expect(new Set(CONTAS.map((c) => c.id)).size).toBe(CONTAS.length);
    for (const conta of CONTAS) {
      expect(PROVEDORES.some((p) => p.id === conta.provedor)).toBe(true);
      expect(limitarPercentual(conta.janelaPercentual)).toBe(conta.janelaPercentual);
      expect(limitarPercentual(conta.semanaPercentual)).toBe(conta.semanaPercentual);
    }
  });

  it('a conta ativa inicial existe e o id desconhecido cai na primeira conta', () => {
    expect(contaPorId(CONTAS, CONTA_ATIVA_INICIAL).id).toBe(CONTA_ATIVA_INICIAL);
    expect(contaPorId(CONTAS, 'nao-existe').id).toBe(CONTAS[0]!.id);
  });

  it('agrupa por provedor na ordem dos provedores e omite provedor sem conta', () => {
    const grupos = agruparPorProvedor(CONTAS);
    expect(grupos.map((g) => g.provedor.id)).toEqual(['claude', 'codex', 'grok', 'gemini']);
    expect(grupos[0]!.contas.map((c) => c.apelido)).toEqual(['Conta 1', 'Conta 2']);
    expect(agruparPorProvedor(CONTAS.filter((c) => c.provedor === 'grok')).map((g) => g.provedor.id)).toEqual(['grok']);
  });
});

describe('formatação de tokens e custo', () => {
  it.each([
    [0, '0'],
    [999, '999'],
    [1000, '1 mil'],
    [12_400, '12,4 mil'],
    [842_000, '842 mil'],
    [999_600, '1 mi'],
    [1_200_000, '1,2 mi'],
  ])('%s tokens viram "%s"', (tokens, texto) => {
    expect(formatarTokens(tokens)).toBe(texto);
  });

  it('formata o custo estimado em dólar, com vírgula decimal', () => {
    expect(formatarCusto(12.4)).toBe('US$ 12,40');
    expect(formatarCusto(1234.5)).toBe('US$ 1.234,50');
    expect(formatarCusto(0)).toBe('US$ 0,00');
  });

  it('calcula a largura relativa da barra, com piso visível para valor pequeno', () => {
    expect(percentualDoMaximo(50, 100)).toBe(50);
    expect(percentualDoMaximo(100, 100)).toBe(100);
    expect(percentualDoMaximo(0, 100)).toBe(0);
    expect(percentualDoMaximo(1, 1000)).toBe(2);
    expect(percentualDoMaximo(5, 0)).toBe(0);
  });
});

describe('consumo de exemplo', () => {
  it('é determinístico e só cita contas e dias que existem', () => {
    expect(gerarRegistrosDeExemplo()).toEqual(REGISTROS_DE_EXEMPLO);
    const ids = new Set(CONTAS.map((c) => c.id));
    expect(REGISTROS_DE_EXEMPLO.every((r) => ids.has(r.contaId) && r.dia >= 0 && r.dia < DIAS.length && r.tokens > 0 && r.custo > 0)).toBe(true);
  });

  it('as somas por dia, conta, projeto e autor fecham com o total geral', () => {
    const total = totalGeral(REGISTROS_DE_EXEMPLO);
    const chaves: Array<(registro: Registro) => string> = [(r) => String(r.dia), (r) => r.contaId, (r) => r.projeto, (r) => r.autor];
    for (const chave of chaves) {
      const totais = somarPor(REGISTROS_DE_EXEMPLO, chave);
      expect(totais.reduce((soma, t) => soma + t.tokens, 0)).toBe(total.tokens);
      expect(Math.round(totais.reduce((soma, t) => soma + t.custo, 0) * 100) / 100).toBe(total.custo);
    }
  });

  it('totaisPorDia devolve um item por dia, com zero nos dias sem registro', () => {
    expect(totaisPorDia(REGISTROS_DE_EXEMPLO)).toHaveLength(DIAS.length);
    expect(totaisPorDia([])).toEqual(DIAS.map((_, i) => ({ chave: String(i), tokens: 0, custo: 0 })));
  });

  it('ordena do maior para o menor número de tokens', () => {
    const ordenado = ordenarPorTokens(somarPor(REGISTROS_DE_EXEMPLO, (r) => r.projeto));
    expect(ordenado.map((t) => t.tokens)).toEqual(ordenado.map((t) => t.tokens).toSorted((a, b) => b - a));
  });

  it('filtra por provedor, e "todos" devolve tudo', () => {
    expect(filtrarPorProvedor(REGISTROS_DE_EXEMPLO, CONTAS, 'todos')).toHaveLength(REGISTROS_DE_EXEMPLO.length);
    const claude = filtrarPorProvedor(REGISTROS_DE_EXEMPLO, CONTAS, 'claude');
    expect(claude.length).toBeGreaterThan(0);
    expect(claude.every((r) => r.contaId.startsWith('claude-'))).toBe(true);
    expect(filtrarPorProvedor(REGISTROS_DE_EXEMPLO, [], 'claude')).toEqual([]);
  });

  it('total geral de lista vazia é zero', () => {
    expect(totalGeral([])).toEqual({ tokens: 0, custo: 0 });
  });
});
