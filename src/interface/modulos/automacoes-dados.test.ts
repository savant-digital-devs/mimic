import { describe, expect, it } from 'vitest';
import {
  alternarResponsavel,
  alternarWorkspace,
  aprovarExecucao,
  AUTOMACOES_DE_EXEMPLO,
  criarAutomacaoDoModelo,
  criarAutomacaoEmBranco,
  criarExecucaoManual,
  criarPasso,
  definirModoDoEscopo,
  descreverEscopo,
  descreverGatilho,
  descreverProximaExecucao,
  estimarCustoUsd,
  estimarDuracaoSegundos,
  EXECUCOES_DE_EXEMPLO,
  execucoesDaAutomacao,
  formatarCusto,
  formatarDuracao,
  formatarInicioDaExecucao,
  gatilhoPadrao,
  gerarId,
  lerHorario,
  MODELOS_DE_AUTOMACAO,
  moverPasso,
  personasDaAutomacao,
  problemasDaAutomacao,
  proximaAutomacao,
  proximaExecucao,
  removerAutomacao,
  removerPasso,
  resumirExecucoes,
  atualizarAutomacao,
  atualizarPasso,
  type Automacao,
  type Escopo,
  type Gatilho,
  type Passo,
} from './automacoes-dados';

const reviewDasOito: Gatilho = { tipo: 'horario', recorrencia: 'uteis', hora: '08:00' };

function automacaoDeTeste(alteracoes: Partial<Automacao> = {}): Automacao {
  return { ...criarAutomacaoDoModelo(MODELOS_DE_AUTOMACAO[0]!, 'auto-teste'), ativa: true, ...alteracoes };
}

describe('descreverGatilho', () => {
  it('escreve horário, evento e manual em português', () => {
    expect(descreverGatilho(reviewDasOito)).toBe('Dias úteis às 08:00');
    expect(descreverGatilho({ tipo: 'horario', recorrencia: 'todos', hora: '02:00' })).toBe('Todos os dias às 02:00');
    expect(descreverGatilho({ tipo: 'evento', evento: 'pr-aberta' })).toBe('Quando uma PR é aberta');
    expect(descreverGatilho({ tipo: 'evento', evento: 'alarme-cloudwatch' })).toBe('Quando um alarme do CloudWatch dispara');
    expect(descreverGatilho({ tipo: 'manual' })).toBe('Manual, quando você pedir');
  });
});

describe('lerHorario', () => {
  it('aceita HH:MM válido e recusa o resto', () => {
    expect(lerHorario('08:00')).toEqual({ horas: 8, minutos: 0 });
    expect(lerHorario('23:59')).toEqual({ horas: 23, minutos: 59 });
    expect(lerHorario('24:00')).toBeNull();
    expect(lerHorario('8:00')).toBeNull();
    expect(lerHorario('12:60')).toBeNull();
    expect(lerHorario('')).toBeNull();
  });
});

describe('proximaExecucao', () => {
  it('no mesmo dia, se o horário ainda não passou', () => {
    const proxima = proximaExecucao(reviewDasOito, new Date(2026, 10, 24, 7, 0));
    expect(proxima).toEqual(new Date(2026, 10, 24, 8, 0));
  });

  it('no dia útil seguinte, se o horário já passou', () => {
    const proxima = proximaExecucao(reviewDasOito, new Date(2026, 10, 24, 8, 0));
    expect(proxima).toEqual(new Date(2026, 10, 25, 8, 0));
  });

  it('pula o fim de semana nos dias úteis', () => {
    const sextaDepois = new Date(2026, 10, 27, 9, 0);
    expect(sextaDepois.getDay()).toBe(5);
    expect(proximaExecucao(reviewDasOito, sextaDepois)).toEqual(new Date(2026, 10, 30, 8, 0));
  });

  it('respeita a recorrência semanal', () => {
    const segundas: Gatilho = { tipo: 'horario', recorrencia: 'segunda', hora: '09:30' };
    expect(proximaExecucao(segundas, new Date(2026, 10, 24, 12, 0))).toEqual(new Date(2026, 10, 30, 9, 30));
  });

  it('vira o mês e o ano', () => {
    const todos: Gatilho = { tipo: 'horario', recorrencia: 'todos', hora: '02:00' };
    expect(proximaExecucao(todos, new Date(2026, 11, 31, 23, 0))).toEqual(new Date(2027, 0, 1, 2, 0));
  });

  it('devolve null para evento, manual e horário inválido', () => {
    const agora = new Date(2026, 10, 24, 7, 0);
    expect(proximaExecucao({ tipo: 'manual' }, agora)).toBeNull();
    expect(proximaExecucao({ tipo: 'evento', evento: 'pr-aberta' }, agora)).toBeNull();
    expect(proximaExecucao({ tipo: 'horario', recorrencia: 'uteis', hora: '99:99' }, agora)).toBeNull();
  });
});

describe('descreverProximaExecucao', () => {
  const terca7h = new Date(2026, 10, 24, 7, 0);

  it('usa hoje, amanhã e o dia da semana', () => {
    expect(descreverProximaExecucao(automacaoDeTeste(), terca7h)).toBe('Hoje às 08:00');
    expect(descreverProximaExecucao(automacaoDeTeste(), new Date(2026, 10, 24, 9, 0))).toBe('Amanhã às 08:00');
    expect(descreverProximaExecucao(automacaoDeTeste(), new Date(2026, 10, 27, 9, 0))).toBe('Seg às 08:00');
  });

  it('usa a data quando falta uma semana ou mais', () => {
    const sextas = automacaoDeTeste({ gatilho: { tipo: 'horario', recorrencia: 'sexta', hora: '08:00' } });
    expect(descreverProximaExecucao(sextas, new Date(2026, 10, 27, 9, 0))).toBe('Sex, 04/12 às 08:00');
    expect(descreverProximaExecucao(sextas, new Date(2026, 10, 24, 9, 0))).toBe('Sex às 08:00');
  });

  it('explica a automação desligada, de evento e manual', () => {
    expect(descreverProximaExecucao(automacaoDeTeste({ ativa: false }), terca7h)).toBe('Desligada');
    expect(descreverProximaExecucao(automacaoDeTeste({ gatilho: { tipo: 'evento', evento: 'pr-aberta' } }), terca7h)).toBe('Aguardando o evento');
    expect(descreverProximaExecucao(automacaoDeTeste({ gatilho: { tipo: 'manual' } }), terca7h)).toBe('Só quando você pedir');
  });

  it('avisa horário inválido', () => {
    expect(descreverProximaExecucao(automacaoDeTeste({ gatilho: { tipo: 'horario', recorrencia: 'uteis', hora: 'abc' } }), terca7h)).toBe('Horário inválido');
  });
});

describe('formatação', () => {
  it('formata a duração', () => {
    expect(formatarDuracao(0)).toBe('0 s');
    expect(formatarDuracao(18)).toBe('18 s');
    expect(formatarDuracao(60)).toBe('1 min');
    expect(formatarDuracao(252)).toBe('4 min 12 s');
    expect(formatarDuracao(305)).toBe('5 min 05 s');
    expect(formatarDuracao(3720)).toBe('1 h 02 min');
    expect(formatarDuracao(-5)).toBe('0 s');
  });

  it('formata o custo com vírgula', () => {
    expect(formatarCusto(0.4)).toBe('US$ 0,40');
    expect(formatarCusto(12)).toBe('US$ 12,00');
  });

  it('formata o início da execução e tolera data ruim', () => {
    expect(formatarInicioDaExecucao('2026-11-24T08:00:00')).toBe('Ter, 24/11 às 08:00');
    expect(formatarInicioDaExecucao('lixo')).toBe('Data desconhecida');
  });
});

describe('execuções', () => {
  it('resume contagens, custo e duração média', () => {
    const resumo = resumirExecucoes(execucoesDaAutomacao(EXECUCOES_DE_EXEMPLO, 'auto-1'));
    expect(resumo.total).toBe(5);
    expect(resumo.ok).toBe(3);
    expect(resumo.falhou).toBe(1);
    expect(resumo.aguardando).toBe(1);
    expect(resumo.custoUsd).toBe(1.84);
    expect(resumo.duracaoMediaSegundos).toBe(199);
  });

  it('resume lista vazia sem dividir por zero', () => {
    expect(resumirExecucoes([])).toEqual({ total: 0, ok: 0, falhou: 0, aguardando: 0, custoUsd: 0, duracaoMediaSegundos: 0 });
  });

  it('lista da mais recente para a mais antiga e só da automação pedida', () => {
    const lista = execucoesDaAutomacao(EXECUCOES_DE_EXEMPLO, 'auto-1');
    expect(lista.map((e) => e.id)).toEqual(['exec-1', 'exec-2', 'exec-3', 'exec-4', 'exec-5']);
    expect(execucoesDaAutomacao(EXECUCOES_DE_EXEMPLO, 'inexistente')).toEqual([]);
  });

  it('aprovar muda só a execução que aguardava', () => {
    const depois = aprovarExecucao(EXECUCOES_DE_EXEMPLO, 'exec-1');
    expect(depois.find((e) => e.id === 'exec-1')?.estado).toBe('ok');
    expect(depois.find((e) => e.id === 'exec-3')?.estado).toBe('falhou');
    expect(aprovarExecucao(EXECUCOES_DE_EXEMPLO, 'exec-3')).toEqual(EXECUCOES_DE_EXEMPLO);
  });

  it('a execução manual espera aprovação quando a saída pede, senão conclui', () => {
    const agora = new Date(2026, 10, 24, 14, 5);
    const pedindo = criarExecucaoManual(automacaoDeTeste(), EXECUCOES_DE_EXEMPLO, agora);
    expect(pedindo.estado).toBe('aguardando');
    expect(pedindo.origem).toBe('manual');
    expect(pedindo.inicio).toBe('2026-11-24T14:05:00');
    expect(pedindo.id).toBe('exec-11');
    const comentando = criarExecucaoManual(automacaoDeTeste({ saida: { acao: 'comentar', notificarNoMimic: false } }), EXECUCOES_DE_EXEMPLO, agora);
    expect(comentando.estado).toBe('ok');
  });

  it('estima duração e custo: paralelo conta uma rodada, sequencial soma as personas', () => {
    const passos: Passo[] = [
      { id: 'a', titulo: 'A', detalhe: '', responsaveis: ['kaiser'], paralelo: false },
      { id: 'b', titulo: 'B', detalhe: '', responsaveis: ['rollo', 'lagertha', 'bjorn'], paralelo: true },
      { id: 'c', titulo: 'C', detalhe: '', responsaveis: ['floki', 'ivar'], paralelo: false },
    ];
    expect(estimarDuracaoSegundos(passos)).toBe(40 + 40 + 80);
    expect(estimarCustoUsd(passos)).toBe(0.42);
    expect(estimarDuracaoSegundos([])).toBe(0);
  });
});

describe('edição dos passos', () => {
  const passos = automacaoDeTeste().passos;

  it('move para cima e para baixo sem mudar o original', () => {
    const descido = moverPasso(passos, 'passo-1', 1);
    expect(descido.map((p) => p.id)).toEqual(['passo-2', 'passo-1', 'passo-3', 'passo-4']);
    expect(passos.map((p) => p.id)).toEqual(['passo-1', 'passo-2', 'passo-3', 'passo-4']);
    expect(moverPasso(passos, 'passo-4', -1).map((p) => p.id)).toEqual(['passo-1', 'passo-2', 'passo-4', 'passo-3']);
  });

  it('não move além das pontas nem um passo inexistente', () => {
    expect(moverPasso(passos, 'passo-1', -1).map((p) => p.id)).toEqual(passos.map((p) => p.id));
    expect(moverPasso(passos, 'passo-4', 1).map((p) => p.id)).toEqual(passos.map((p) => p.id));
    expect(moverPasso(passos, 'nao-existe', 1).map((p) => p.id)).toEqual(passos.map((p) => p.id));
  });

  it('adiciona um passo com id novo e remove por id', () => {
    const novo = criarPasso(passos);
    expect(novo.id).toBe('passo-5');
    expect(novo.responsaveis).toEqual(['kaiser']);
    expect(removerPasso(passos, 'passo-2').map((p) => p.id)).toEqual(['passo-1', 'passo-3', 'passo-4']);
  });

  it('não repete id depois de remover um passo do meio', () => {
    const semOMeio = removerPasso(passos, 'passo-2');
    expect(criarPasso(semOMeio).id).toBe('passo-5');
  });

  it('atualiza só o passo pedido', () => {
    const depois = atualizarPasso(passos, 'passo-2', { titulo: 'Outro título' });
    expect(depois[1]?.titulo).toBe('Outro título');
    expect(depois[0]).toBe(passos[0]);
  });

  it('alterna responsável, mantém ao menos um e desliga o paralelo com uma persona só', () => {
    const paralelo = passos[2] as Passo;
    expect(paralelo.responsaveis).toEqual(['lagertha', 'rollo', 'bjorn']);
    const comFloki = alternarResponsavel(paralelo, 'floki');
    expect(comFloki.responsaveis).toEqual(['lagertha', 'rollo', 'bjorn', 'floki']);
    const semRollo = alternarResponsavel(paralelo, 'rollo');
    expect(semRollo.responsaveis).toEqual(['lagertha', 'bjorn']);
    expect(semRollo.paralelo).toBe(true);
    const sozinho = alternarResponsavel(alternarResponsavel(semRollo, 'bjorn'), 'lagertha');
    expect(sozinho.responsaveis).toEqual(['lagertha']);
    expect(sozinho.paralelo).toBe(false);
  });
});

describe('escopo', () => {
  it('em modo um, escolher outro workspace troca o escolhido', () => {
    expect(alternarWorkspace({ modo: 'um', workspaces: ['mimic'] }, 'geopay-front')).toEqual({ modo: 'um', workspaces: ['geopay-front'] });
  });

  it('em modo vários, alterna e mantém ao menos um', () => {
    const base: Escopo = { modo: 'varios', workspaces: ['mimic', 'geopay-front'] };
    expect(alternarWorkspace(base, 'salvador-app').workspaces).toEqual(['mimic', 'geopay-front', 'salvador-app']);
    expect(alternarWorkspace(base, 'mimic').workspaces).toEqual(['geopay-front']);
    expect(alternarWorkspace({ modo: 'varios', workspaces: ['mimic'] }, 'mimic').workspaces).toEqual(['mimic']);
  });

  it('trocar para um workspace só guarda o primeiro', () => {
    expect(definirModoDoEscopo({ modo: 'varios', workspaces: ['mimic', 'geopay-front'] }, 'um')).toEqual({ modo: 'um', workspaces: ['mimic'] });
    expect(definirModoDoEscopo({ modo: 'um', workspaces: ['mimic'] }, 'varios')).toEqual({ modo: 'varios', workspaces: ['mimic'] });
  });

  it('descreve o escopo', () => {
    expect(descreverEscopo({ modo: 'um', workspaces: ['mimic'] })).toBe('mimic');
    expect(descreverEscopo({ modo: 'varios', workspaces: ['a', 'b', 'c'] })).toBe('3 workspaces (modo compartilhado)');
    expect(descreverEscopo({ modo: 'varios', workspaces: [] })).toBe('Nenhum workspace');
  });
});

describe('validação', () => {
  it('uma automação completa não tem problema', () => {
    expect(problemasDaAutomacao(automacaoDeTeste())).toEqual([]);
  });

  it('aponta nome, horário, passos e título vazios', () => {
    const ruim = automacaoDeTeste({ nome: '  ', gatilho: { tipo: 'horario', recorrencia: 'uteis', hora: '7h' }, passos: [] });
    expect(problemasDaAutomacao(ruim)).toEqual(['Dê um nome à automação.', 'O horário do gatilho está inválido; use o formato HH:MM.', 'Adicione pelo menos um passo.']);
    const semTitulo = automacaoDeTeste({ passos: [{ id: 'p', titulo: '', detalhe: '', responsaveis: [], paralelo: false }] });
    expect(problemasDaAutomacao(semTitulo)).toEqual(['O passo 1 está sem título.', 'O passo 1 está sem persona responsável.']);
  });
});

describe('modelos e dados de exemplo', () => {
  it('há os quatro modelos pedidos, todos válidos', () => {
    expect(MODELOS_DE_AUTOMACAO.map((m) => m.nome)).toEqual([
      'Code review às 8h',
      'Triagem de alarmes do CloudWatch',
      'Resumo diário do que mudou',
      'Testar fluxo crítico toda noite',
    ]);
    for (const modelo of MODELOS_DE_AUTOMACAO) {
      expect(problemasDaAutomacao(criarAutomacaoDoModelo(modelo, 'x'))).toEqual([]);
    }
  });

  it('criar do modelo gera uma cópia desligada que não altera o modelo', () => {
    const modelo = MODELOS_DE_AUTOMACAO[0]!;
    const copia = criarAutomacaoDoModelo(modelo, 'auto-9');
    expect(copia.ativa).toBe(false);
    copia.passos[0]!.titulo = 'Mudei';
    copia.escopo.workspaces.push('outro');
    expect(modelo.automacao.passos[0]!.titulo).toBe('Listar as PRs abertas');
    expect(modelo.automacao.escopo.workspaces).not.toContain('outro');
  });

  it('o code review das 8h usa Kaiser e as três revisoras em paralelo', () => {
    const review = criarAutomacaoDoModelo(MODELOS_DE_AUTOMACAO[0]!, 'x');
    expect(personasDaAutomacao(review)).toEqual(['kaiser', 'lagertha', 'rollo', 'bjorn']);
    expect(review.passos.find((p) => p.paralelo)?.responsaveis).toEqual(['lagertha', 'rollo', 'bjorn']);
  });

  it('a automação em branco tem pelo menos o que a validação exige, menos o nome vazio', () => {
    expect(problemasDaAutomacao(criarAutomacaoEmBranco('auto-0'))).toEqual([]);
  });

  it('os ids de exemplo são únicos e toda execução aponta para uma automação existente', () => {
    const ids = AUTOMACOES_DE_EXEMPLO.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    const execIds = EXECUCOES_DE_EXEMPLO.map((e) => e.id);
    expect(new Set(execIds).size).toBe(execIds.length);
    for (const e of EXECUCOES_DE_EXEMPLO) expect(ids).toContain(e.automacaoId);
  });

  it('o exemplo mistura ligadas e desligadas', () => {
    expect(AUTOMACOES_DE_EXEMPLO.some((a) => a.ativa)).toBe(true);
    expect(AUTOMACOES_DE_EXEMPLO.some((a) => !a.ativa)).toBe(true);
  });
});

describe('lista de automações', () => {
  const lista = [...AUTOMACOES_DE_EXEMPLO];

  it('atualiza e remove por id sem tocar nas outras', () => {
    const depois = atualizarAutomacao(lista, 'auto-2', { ativa: false });
    expect(depois.find((a) => a.id === 'auto-2')?.ativa).toBe(false);
    expect(depois.find((a) => a.id === 'auto-1')).toBe(lista[0]);
    expect(removerAutomacao(lista, 'auto-3').map((a) => a.id)).toEqual(['auto-1', 'auto-2', 'auto-4', 'auto-5']);
  });

  it('gera ids que não colidem', () => {
    expect(gerarId(['auto-1', 'auto-2'], 'auto')).toBe('auto-3');
    expect(gerarId(['auto-2', 'auto-3'], 'auto')).toBe('auto-4');
    expect(gerarId([], 'auto')).toBe('auto-1');
  });
});

describe('gatilho padrão e próxima automação', () => {
  it('cada tipo de gatilho nasce com um valor válido', () => {
    expect(gatilhoPadrao('horario')).toEqual({ tipo: 'horario', recorrencia: 'uteis', hora: '08:00' });
    expect(gatilhoPadrao('evento')).toEqual({ tipo: 'evento', evento: 'pr-aberta' });
    expect(gatilhoPadrao('manual')).toEqual({ tipo: 'manual' });
  });

  it('acha a automação ligada que roda primeiro, ignorando desligadas, eventos e manuais', () => {
    const lista = [...AUTOMACOES_DE_EXEMPLO];
    const achada = proximaAutomacao(lista, new Date(2026, 10, 24, 7, 0));
    expect(achada?.automacao.id).toBe('auto-1');
    expect(achada?.quando).toEqual(new Date(2026, 10, 24, 8, 0));
    const depoisDoReview = proximaAutomacao(lista, new Date(2026, 10, 24, 9, 0));
    expect(depoisDoReview?.automacao.id).toBe('auto-4');
    expect(depoisDoReview?.quando).toEqual(new Date(2026, 10, 24, 17, 30));
  });

  it('devolve null quando nada está agendado', () => {
    expect(proximaAutomacao([], new Date(2026, 10, 24, 7, 0))).toBeNull();
    expect(proximaAutomacao([automacaoDeTeste({ ativa: false })], new Date(2026, 10, 24, 7, 0))).toBeNull();
  });
});
