import { describe, expect, it } from 'vitest';
import {
  ALARMES_DE_EXEMPLO,
  CONSULTA_PADRAO,
  EVENTOS_DE_EXEMPLO,
  GRUPOS_DE_LOGS,
  INTERVALOS,
  alarmesAtivos,
  contarPorNivel,
  eventosNoIntervalo,
  executarInsights,
  formatarIdade,
  formatarTamanho,
  intervaloPorId,
  montarPedidoDeInvestigacao,
} from './cloudwatch-dados';

const LAMBDA = '/aws/lambda/pagamentos-api';
const eventosDaLambda = eventosNoIntervalo(LAMBDA, '24h');

describe('dados de exemplo', () => {
  it('todo evento pertence a um grupo conhecido e tem id único', () => {
    const grupos = new Set(GRUPOS_DE_LOGS.map((g) => g.nome));
    expect(EVENTOS_DE_EXEMPLO.every((e) => grupos.has(e.grupo))).toBe(true);
    expect(new Set(EVENTOS_DE_EXEMPLO.map((e) => e.id)).size).toBe(EVENTOS_DE_EXEMPLO.length);
  });

  it('todo alarme com grupo aponta para um grupo conhecido', () => {
    const grupos = new Set(GRUPOS_DE_LOGS.map((g) => g.nome));
    expect(ALARMES_DE_EXEMPLO.filter((a) => a.grupo !== null).every((a) => a.grupo !== null && grupos.has(a.grupo))).toBe(true);
  });

  it('os intervalos crescem e o de 24 h pega mais eventos que o de 15 min', () => {
    expect(INTERVALOS.map((i) => i.minutos)).toEqual([15, 60, 1440]);
    expect(eventosNoIntervalo(LAMBDA, '15m').length).toBeLessThan(eventosNoIntervalo(LAMBDA, '1h').length);
    expect(eventosNoIntervalo(LAMBDA, '1h').length).toBeLessThan(eventosNoIntervalo(LAMBDA, '24h').length);
  });
});

describe('eventosNoIntervalo e contarPorNivel', () => {
  it('só devolve eventos do grupo e dentro do intervalo', () => {
    const eventos = eventosNoIntervalo(LAMBDA, '15m');
    expect(eventos.every((e) => e.grupo === LAMBDA && e.minutosAtras <= 15)).toBe(true);
  });

  it('conta cada nível', () => {
    expect(contarPorNivel(eventosNoIntervalo(LAMBDA, '15m'))).toEqual({ ERROR: 3, WARN: 2, INFO: 1 });
    expect(contarPorNivel([])).toEqual({ ERROR: 0, WARN: 0, INFO: 0 });
  });
});

describe('executarInsights', () => {
  it('roda a consulta padrão: só erros, do mais recente para o mais antigo, até o limite', () => {
    const r = executarInsights(CONSULTA_PADRAO, eventosDaLambda);
    expect(r.tipo).toBe('eventos');
    if (r.tipo !== 'eventos') return;
    expect(r.eventos.every((e) => e.nivel === 'ERROR')).toBe(true);
    expect(r.eventos.map((e) => e.minutosAtras)).toEqual([...r.eventos.map((e) => e.minutosAtras)].sort((a, b) => a - b));
    expect(r.varridos).toBe(eventosDaLambda.length);
  });

  it('filtra por texto e por expressão regular, sem diferenciar maiúsculas', () => {
    const porTexto = executarInsights('fields @message | filter @message like "TIMEOUT"', eventosDaLambda);
    const porRegex = executarInsights('fields @message | filter @message like /timeout|refused/', eventosDaLambda);
    expect(porTexto.tipo === 'eventos' && porTexto.eventos.length).toBe(3);
    expect(porRegex.tipo === 'eventos' && porRegex.eventos.length).toBe(4);
  });

  it('o pipe dentro da regex não separa comandos', () => {
    const r = executarInsights('filter @message like /estorno|aprovado/ | limit 2', eventosDaLambda);
    expect(r.tipo === 'eventos' && r.eventos).toHaveLength(2);
  });

  it('combina filtros em sequência e aceita a negação de nível', () => {
    const r = executarInsights('filter nivel != "INFO" | filter @message like "cartão"', eventosDaLambda);
    expect(r.tipo === 'eventos' && r.eventos.every((e) => e.nivel !== 'INFO' && /cartão/i.test(e.mensagem))).toBe(true);
  });

  it('ordena em ordem crescente e respeita o limit', () => {
    const r = executarInsights('sort @timestamp asc | limit 3', eventosDaLambda);
    expect(r.tipo === 'eventos' && r.eventos.map((e) => e.minutosAtras)).toEqual([870, 310, 95]);
  });

  it('agrupa e conta por nível', () => {
    const r = executarInsights('stats count(*) by nivel', eventosNoIntervalo(LAMBDA, '1h'));
    expect(r).toMatchObject({ tipo: 'estatisticas', colunas: ['nivel', 'count(*)'] });
    if (r.tipo === 'estatisticas') expect(r.linhas[0]).toEqual({ nivel: 'ERROR', 'count(*)': 4 });
  });

  it.each([
    ['', 'Escreva uma consulta antes de executar.'],
    ['parse @message "x"', 'O comando "parse" ainda não faz parte da prévia. Use fields, filter, sort, limit ou stats.'],
    ['filter @message like /(/', 'Expressão regular inválida: /(/.'],
    ['filter foo = 1', 'Filtro não entendido: "foo = 1". Use @message like /texto/ ou nivel = "ERROR".'],
    ['limit muitos', 'O comando limit precisa de um número, como limit 20.'],
    ['fields', 'O comando fields precisa de ao menos um campo, como @timestamp ou @message.'],
  ])('explica o erro de "%s"', (consulta, mensagem) => {
    expect(executarInsights(consulta, eventosDaLambda)).toEqual({ tipo: 'erro', mensagem });
  });

  it('devolve lista vazia, e não erro, quando nada casa', () => {
    expect(executarInsights('filter @message like "inexistente"', eventosDaLambda)).toMatchObject({ tipo: 'eventos', eventos: [] });
  });
});

describe('alarmesAtivos', () => {
  it('só traz os em alarme, do mais recente para o mais antigo', () => {
    const ativos = alarmesAtivos(ALARMES_DE_EXEMPLO);
    expect(ativos.map((a) => a.id)).toEqual(['a1', 'a3', 'a2']);
    expect(ativos.every((a) => a.estado === 'ALARM')).toBe(true);
  });

  it('não altera a lista original', () => {
    const antes = ALARMES_DE_EXEMPLO.map((a) => a.id);
    alarmesAtivos(ALARMES_DE_EXEMPLO);
    expect(ALARMES_DE_EXEMPLO.map((a) => a.id)).toEqual(antes);
  });
});

describe('formatadores', () => {
  it.each([
    [0, 'agora'],
    [5, 'há 5 min'],
    [60, 'há 1 h'],
    [130, 'há 2 h 10 min'],
    [2880, 'há 2 d'],
  ])('formatarIdade(%i)', (minutos, esperado) => {
    expect(formatarIdade(minutos)).toBe(esperado);
  });

  it('formata o tamanho armazenado', () => {
    expect(formatarTamanho(412)).toBe('412 MB');
    expect(formatarTamanho(3560)).toBe('3,5 GB');
  });
});

describe('montarPedidoDeInvestigacao', () => {
  it('cita o grupo, o intervalo, as contagens e os alarmes ativos ligados a ele', () => {
    const pedido = montarPedidoDeInvestigacao(LAMBDA, intervaloPorId('1h'), eventosNoIntervalo(LAMBDA, '1h'), ALARMES_DE_EXEMPLO);
    expect(pedido).toContain(LAMBDA);
    expect(pedido).toContain('últimos 1 h: 4 erros');
    expect(pedido).toContain('pagamentos-api-erros');
  });

  it('avisa quando nenhum alarme está ligado ao grupo', () => {
    const pedido = montarPedidoDeInvestigacao('/ecs/mimic-api', intervaloPorId('15m'), [], ALARMES_DE_EXEMPLO);
    expect(pedido).toContain('Nenhum alarme ativo');
  });
});
