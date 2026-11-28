import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { soAsPrimeirasAbasVoltaram } from '../../compartilhado/textos';
import type { FaixaDaAba } from '../../compartilhado/terminais/aba';
import type { EntradaGuardada } from '../dados/esquemas';
import { TerminaisGuardados, type AbaParaGuardar } from './guardados';
import { resolverClaude } from './resolver-shell';
import {
  abasCortadas,
  aoReiniciar,
  argumentosDeRetomada,
  FilaDeUmPorVez,
  LIMITE_DE_ABAS_RESTAURADAS,
  planejarRestauracao,
  RestauradorDeTerminais,
  type AbaARestaurar,
  type DependenciasDoRestaurador,
  type OpcoesDaRestauracao,
  type VisaoParaRestaurar,
} from './restaurar';

const U1 = '0b0c0d0e-1111-4222-8333-444455556666';
const U2 = '1b0c0d0e-1111-4222-8333-444455556666';
const CLAUDE = "C:\\Users\\o'brien\\bin\\claude.cmd";
const aba = (numero: number, sessaoClaude: string | null = null, rodando = false): AbaARestaurar => ({ numero, sessaoClaude, rodando });
const RETOMAR: OpcoesDaRestauracao = { retomar: true, claude: CLAUDE };

describe('plano da restauração (R-19.5, R-19.6, R-19.7)', () => {
  it('restaurar reserva números e ordem e não passa de 20', () => {
    const guardadas = Array.from({ length: 25 }, (_, i) => aba(i + 3));
    const plano = planejarRestauracao(guardadas, RETOMAR, new Set());
    expect(plano).toHaveLength(LIMITE_DE_ABAS_RESTAURADAS);
    expect(plano.map((p) => p.numero)).toEqual(guardadas.slice(0, 20).map((a) => a.numero));
    // Um número que já está em uso no projeto (aba criada antes da restauração) vai para o menor livre; os outros ficam.
    const comOcupado = planejarRestauracao([aba(1), aba(3)], RETOMAR, new Set(), [1]);
    expect(comOcupado.map((p) => p.numero)).toEqual([2, 3]);
  });

  it('CA-19.12: 25 abas em terminais.json: voltam as 20 primeiras, na ordem, e 5 não voltaram', () => {
    const guardadas = Array.from({ length: 25 }, (_, i) => aba(i + 1));
    expect(abasCortadas(guardadas.length)).toBe(5);
    expect(abasCortadas(20)).toBe(0);
    expect(abasCortadas(3)).toBe(0);
    const plano = planejarRestauracao(guardadas, RETOMAR, new Set());
    expect(plano.map((p) => p.numero)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(soAsPrimeirasAbasVoltaram(5)).toBe('Só as 20 primeiras abas voltaram; 5 não voltaram');
  });

  it('uuid inválido nunca vira argumento', () => {
    for (const ruim of ['x; calc', `${U1}; calc`, U1.toUpperCase(), `'${U1}'`, '', ' ']) {
      expect(argumentosDeRetomada(CLAUDE, ruim)).toBeNull();
      const [plano] = planejarRestauracao([aba(1, ruim, true)], RETOMAR, new Set());
      expect(plano!.args).toEqual(['-NoLogo']);
      expect(plano!.sessaoClaude).toBeNull();
      expect(plano!.faixa).toBe('rodava');
    }
  });

  it('a aba com sessão no projeto ativo confiável já nasce com o comando que retoma, com a aspa do caminho dobrada', () => {
    const [plano] = planejarRestauracao([aba(1, U1)], RETOMAR, new Set());
    expect(plano).toEqual({ numero: 1, args: ['-NoLogo', '-NoExit', '-Command', `& 'C:\\Users\\o''brien\\bin\\claude.cmd' --resume ${U1}`], faixa: null, sessaoClaude: U1, retomada: U1 });
  });

  it('sem confiança ou sem claude: shell comum com a faixa e a sessão guardada; rodava sem sessão: a outra faixa', () => {
    for (const opcoes of [{ retomar: false, claude: CLAUDE }, { retomar: true, claude: null }]) {
      const plano = planejarRestauracao([aba(1, U1, true), aba(2, null, true), aba(3)], opcoes, new Set());
      expect(plano.map((p) => [p.args, p.faixa, p.sessaoClaude])).toEqual([
        [['-NoLogo'], 'sessao-a-retomar', U1],
        [['-NoLogo'], 'rodava', null],
        [['-NoLogo'], null, null],
      ]);
    }
  });

  it('mesmo uuid em dois projetos retoma uma vez', () => {
    const retomadas = new Set<string>();
    const a = planejarRestauracao([aba(1, U1), aba(2, U2)], RETOMAR, retomadas);
    const b = planejarRestauracao([aba(1, U1)], RETOMAR, retomadas);
    expect(a.map((p) => p.retomada)).toEqual([U1, U2]);
    expect(b[0]).toMatchObject({ args: ['-NoLogo'], retomada: null, sessaoClaude: null, faixa: null });
    // Na mesma lista também.
    expect(planejarRestauracao([aba(1, U1), aba(2, U1)], RETOMAR, new Set()).map((p) => p.retomada)).toEqual([U1, null]);
  });

  it('Tentar de novo mantém a sessão a retomar', () => {
    expect(aoReiniciar({ sessaoClaude: U1 }, new Set())).toEqual({ sessaoClaude: U1, faixa: 'sessao-a-retomar' });
    expect(aoReiniciar({ sessaoClaude: null }, new Set())).toEqual({ sessaoClaude: null, faixa: null });
    expect(aoReiniciar({ sessaoClaude: 'x; calc' }, new Set())).toEqual({ sessaoClaude: null, faixa: null });
  });

  it('Tentar de novo de uma sessão já retomada nesta partida não mostra o botão (ele nunca funcionaria)', () => {
    expect(aoReiniciar({ sessaoClaude: U1 }, new Set([U1]))).toEqual({ sessaoClaude: U1, faixa: null });
  });

  it('aspas tipográficas no caminho do claude não saem da string do PowerShell; caractere de controle não vira comando', () => {
    const caminho = "C:\\Users\\O\u2019Brien \u2018x\u201a y\u201b\\a'b; calc\\claude.cmd";
    const args = argumentosDeRetomada(caminho, U1)!;
    expect(args.slice(0, 3)).toEqual(['-NoLogo', '-NoExit', '-Command']);
    // O próprio analisador do PowerShell: um comando só, cujo primeiro elemento é o caminho inteiro, e o resto é `--resume <uuid>`.
    const script = [
      '$t=$null;$e=$null;$a=[System.Management.Automation.Language.Parser]::ParseInput($env:MIMIC_COMANDO,[ref]$t,[ref]$e)',
      '$c=@($a.FindAll({param($n) $n -is [System.Management.Automation.Language.CommandAst]},$true))',
      '[Console]::OutputEncoding=[Text.Encoding]::UTF8',
      '$el=@($c[0].CommandElements | ForEach-Object { if ($_ -is [System.Management.Automation.Language.StringConstantExpressionAst]) { $_.Value } else { $_.Extent.Text } })',
      '@{erros=$e.Count;comandos=$c.Count;elementos=$el} | ConvertTo-Json -Compress',
    ].join(';');
    const analise = spawnSync('pwsh', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script], { encoding: 'utf8', env: { ...process.env, MIMIC_COMANDO: args[3] }, windowsHide: true });
    expect(analise.status, analise.stderr).toBe(0);
    expect(JSON.parse(analise.stdout)).toEqual({ erros: 0, comandos: 1, elementos: [caminho, '--resume', U1] });
    for (const controle of ['\n', '\r', '\u0000', '\u001b', '\u0085']) expect(argumentosDeRetomada(`C:\\bin${controle}x\\claude.cmd`, U1)).toBeNull();
    // Sem argumento de retomada, a aba volta com a faixa e o botão.
    expect(planejarRestauracao([aba(1, U1)], { retomar: true, claude: 'C:\\a\nb\\claude.cmd' }, new Set())[0]).toMatchObject({ faixa: 'sessao-a-retomar', retomada: null });
  }, 30_000);
});

describe('resolverClaude (R-19.6)', () => {
  const area = mkdtempSync(join(tmpdir(), 'mimic-claude-'));
  afterAll(() => rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }));
  const pasta = (nome: string, ...arquivos: string[]): string => {
    const caminho = join(area, nome);
    mkdirSync(caminho, { recursive: true });
    for (const arquivo of arquivos) writeFileSync(join(caminho, arquivo), '');
    return caminho;
  };

  it('CA-19.7: claude.cmd na pasta do projeto não é resolvido', async () => {
    const projeto = pasta('projeto', 'claude.cmd');
    const bin = pasta(join('projeto', 'node_modules', '.bin'), 'claude.cmd');
    const real = pasta('real', 'claude.cmd');
    expect(await resolverClaude([projeto, bin, '.', 'relativa', real].join(';'), [projeto])).toBe(join(real, 'claude.cmd'));
    expect(await resolverClaude([projeto, bin].join(';'), [projeto])).toBeNull();
  });

  it('acha claude.exe, claude.cmd e claude.bat na ordem do PATH; pasta com o nome não conta', async () => {
    const exe = pasta('com-exe', 'claude.exe', 'claude.cmd');
    const bat = pasta('com-bat', 'claude.bat');
    const falso = pasta(join('com-pasta', 'claude.exe'));
    expect(await resolverClaude([falso, bat, exe].join(';'), [])).toBe(join(bat, 'claude.bat'));
    expect(await resolverClaude([exe, bat].join(';'), [])).toBe(join(exe, 'claude.exe'));
    expect(await resolverClaude(join(area, 'com-pasta'), [])).toBeNull();
  });
});

describe('fila dos outros projetos (R-19.5)', () => {
  it('os shells do projeto ativo sobem antes dos outros, um por vez', async () => {
    const fila = new FilaDeUmPorVez();
    const eventos: string[] = [];
    const subir = (nome: string) => () =>
      new Promise<void>((resolver) => {
        eventos.push(`inicio ${nome}`);
        setTimeout(() => {
          eventos.push(`fim ${nome}`);
          resolver();
        }, 5);
      });
    const b1 = fila.vez(subir('b1'));
    const b2 = fila.vez(() => subir('b2')().then(() => Promise.reject(new Error('falhou'))));
    const c1 = fila.vez(subir('c1'));
    await new Promise((resolver) => setTimeout(resolver, 20));
    expect(eventos, 'nada da fila sobe antes de o ativo ficar pronto').toEqual([]);
    eventos.push('ativo pronto');
    fila.abrir();
    await b1;
    await expect(b2).rejects.toThrow('falhou');
    await c1;
    expect(eventos).toEqual(['ativo pronto', 'inicio b1', 'fim b1', 'inicio b2', 'fim b2', 'inicio c1', 'fim c1']);
  });
});

/** O restaurador com o supervisor, os guardados e o serviço de projetos de mentira. */
function montar(opcoes: { visao: VisaoParaRestaurar; entradas: Record<string, AbaARestaurar[]>; confiaveis?: string[]; claude?: string | null; restaurarFalhaEm?: string }) {
  const estado = { visao: opcoes.visao, confiaveis: new Set(opcoes.confiaveis ?? []) };
  const abasVivas = new Map<string, { id: string; faixa: FaixaDaAba; sessaoClaude: string | null }[]>();
  const retomadas = new Set<string>();
  const chamadas: string[] = [];
  const logs: [string, string][] = [];
  const iniciados: (() => void)[] = [];
  let proximo = 1;
  const dependencias: DependenciasDoRestaurador = {
    visao: () => estado.visao,
    entrada: (id) => (opcoes.entradas[id] ? { abas: opcoes.entradas[id] } : undefined),
    marcarRestaurado: (id) => chamadas.push(`marcar ${id}`),
    restaurar: (id, abas, o) => {
      chamadas.push(`restaurar ${id} retomar=${o.retomar} fila=${o.emFila}`);
      if (id === opcoes.restaurarFalhaEm) throw new Error('falha síncrona');
      const plano = planejarRestauracao(abas, o, retomadas);
      const recriados = plano.map((p) => {
        const terminal = { id: `t${proximo++}`, sessaoClaude: p.sessaoClaude, faixa: p.faixa };
        return { terminal, iniciado: new Promise<void>((resolver) => iniciados.push(resolver)) };
      });
      abasVivas.set(id, recriados.map((r) => ({ ...r.terminal })));
      return recriados;
    },
    abas: (id) => abasVivas.get(id) ?? [],
    podeRetomar: (terminalId) => {
      const sessao = [...abasVivas.values()].flat().find((a) => a.id === terminalId)?.sessaoClaude ?? null;
      return sessao !== null && !retomadas.has(sessao);
    },
    retomar: (terminalId) => {
      chamadas.push(`retomar ${terminalId}`);
      const sessao = [...abasVivas.values()].flat().find((a) => a.id === terminalId)?.sessaoClaude;
      if (sessao) retomadas.add(sessao);
      return Promise.resolve({ terminalId });
    },
    liberarFila: () => chamadas.push('liberar fila'),
    confiavel: (id) => estado.confiaveis.has(id),
    esperarConfianca: () => Promise.resolve(),
    resolverClaude: () => Promise.resolve(opcoes.claude === undefined ? CLAUDE : opcoes.claude),
    log: (codigo, texto) => logs.push([codigo, texto]),
    erro: (erro) => {
      if (opcoes.restaurarFalhaEm === undefined) throw erro;
      chamadas.push(`erro ${(erro as Error).message}`);
    },
  };
  return { restaurador: new RestauradorDeTerminais(dependencias), estado, chamadas, logs, iniciados, abasVivas, retomadas };
}

const disponivel = (id: string) => ({ id, estado: 'disponivel' });

describe('restaurador (R-19.5, R-19.6, D-309)', () => {
  it('o ativo volta primeiro e retoma; os outros vão para a fila, liberada quando os shells do ativo ficam prontos', async () => {
    const m = montar({ visao: { ativoId: 'b', projetos: [disponivel('a'), disponivel('b')] }, entradas: { a: [aba(1, U1)], b: [aba(1, U2), aba(2)] }, confiaveis: ['a', 'b'] });
    await m.restaurador.mudou();
    expect(m.chamadas).toEqual(['restaurar b retomar=true fila=false', 'marcar b', 'restaurar a retomar=false fila=true', 'marcar a']);
    m.iniciados[0]!();
    await new Promise((resolver) => setTimeout(resolver, 0));
    expect(m.chamadas).not.toContain('liberar fila');
    m.iniciados[1]!();
    await vi.waitFor(() => expect(m.chamadas).toContain('liberar fila'));
    // `a` só retoma quando é ativado pela primeira vez, e uma vez só.
    expect(m.chamadas.filter((c) => c.startsWith('retomar'))).toEqual([]);
    m.estado.visao = { ...m.estado.visao, ativoId: 'a' };
    await m.restaurador.mudou();
    m.estado.visao = { ...m.estado.visao, ativoId: 'b' };
    await m.restaurador.mudou();
    m.estado.visao = { ...m.estado.visao, ativoId: 'a' };
    await m.restaurador.mudou();
    expect(m.chamadas.filter((c) => c.startsWith('retomar'))).toEqual(['retomar t3']);
  });

  it('projeto ativo indisponível: nada retoma até voltar', async () => {
    const m = montar({ visao: { ativoId: 'a', projetos: [{ id: 'a', estado: 'indisponivel' }, disponivel('b')] }, entradas: { a: [aba(1, U1)], b: [aba(1, U2)] }, confiaveis: ['a', 'b'] });
    await m.restaurador.mudou();
    expect(m.chamadas).toEqual(['restaurar b retomar=false fila=true', 'marcar b']);
    // A partida termina com o ativo fora: a fila dos outros não espera mais por ele, e ninguém retomou.
    await m.restaurador.partidaConcluida();
    expect(m.chamadas.at(-1)).toBe('liberar fila');
    expect(m.chamadas.filter((c) => c.startsWith('retomar'))).toEqual([]);
    // "Tentar de novo" com a pasta de volta: `a` volta e retoma, por ser o ativo.
    m.estado.visao = { ativoId: 'a', projetos: [disponivel('a'), disponivel('b')] };
    await m.restaurador.mudou();
    expect(m.chamadas.slice(-2)).toEqual(['restaurar a retomar=true fila=false', 'marcar a']);
  });

  it('CA-19.11: voltar a indisponível e disponível de novo não duplica; recarregar a interface também não (CA-19.13)', async () => {
    const m = montar({ visao: { ativoId: 'a', projetos: [disponivel('a')] }, entradas: { a: [aba(1), aba(2)] } });
    await m.restaurador.mudou();
    m.estado.visao = { ativoId: 'a', projetos: [{ id: 'a', estado: 'indisponivel' }] };
    await m.restaurador.mudou();
    m.estado.visao = { ativoId: 'a', projetos: [disponivel('a')] };
    await m.restaurador.mudou();
    await m.restaurador.mudou();
    expect(m.chamadas.filter((c) => c.startsWith('restaurar'))).toEqual(['restaurar a retomar=false fila=false']);
  });

  it('sem confiança, nada retoma: nem na partida nem na ativação', async () => {
    const m = montar({ visao: { ativoId: 'a', projetos: [disponivel('a'), disponivel('b')] }, entradas: { a: [aba(1, U1)], b: [aba(1, U2)] } });
    await m.restaurador.mudou();
    m.estado.visao = { ...m.estado.visao, ativoId: 'b' };
    await m.restaurador.mudou();
    expect(m.chamadas.filter((c) => c.startsWith('restaurar'))).toEqual(['restaurar a retomar=false fila=false', 'restaurar b retomar=false fila=true']);
    expect(m.chamadas.filter((c) => c.startsWith('retomar'))).toEqual([]);
    expect(m.abasVivas.get('a')![0]!.faixa).toBe('sessao-a-retomar');
  });

  it('a retomada na primeira ativação segue a sessão, não a faixa: um processo breve que tirou a faixa não a pula', async () => {
    const m = montar({ visao: { ativoId: 'a', projetos: [disponivel('a'), disponivel('b')] }, entradas: { a: [aba(1)], b: [aba(1, U1), aba(2, U2)] }, confiaveis: ['a', 'b'] });
    await m.restaurador.mudou();
    // Antes de B ser ativado, um ajudante do prompt rodou nas duas abas e a faixa sumiu; a de U2 já foi retomada por outro caminho.
    for (const viva of m.abasVivas.get('b')!) viva.faixa = null;
    m.retomadas.add(U2);
    const [comU1] = m.abasVivas.get('b')!.map((v) => v.id);
    m.estado.visao = { ...m.estado.visao, ativoId: 'b' };
    await m.restaurador.mudou();
    expect(m.chamadas.filter((c) => c.startsWith('retomar'))).toEqual([`retomar ${comU1}`]);
  });

  it('projeto sem nada guardado vale como restaurado e, se é o ativo, libera a fila na hora', async () => {
    const m = montar({ visao: { ativoId: 'a', projetos: [disponivel('a'), disponivel('b')] }, entradas: { b: [aba(1)] } });
    await m.restaurador.mudou();
    expect(m.chamadas).toEqual(['marcar a', 'liberar fila', 'restaurar b retomar=false fila=true', 'marcar b']);
  });

  it('restaurar que lança no projeto ativo: ele vale como restaurado, a fila dos outros é liberada e os outros voltam', async () => {
    const m = montar({ visao: { ativoId: 'a', projetos: [disponivel('a'), disponivel('b')] }, entradas: { a: [aba(1)], b: [aba(1)] }, restaurarFalhaEm: 'a' });
    await m.restaurador.mudou();
    expect(m.chamadas).toEqual(['restaurar a retomar=false fila=false', 'erro falha síncrona', 'marcar a', 'liberar fila', 'restaurar b retomar=false fila=true', 'marcar b']);
    await m.restaurador.partidaConcluida();
    expect(m.chamadas.filter((c) => c === 'liberar fila')).toHaveLength(1);
  });

  it('log terminais.restaurados só com contagens', async () => {
    const m = montar({ visao: { ativoId: 'a', projetos: [disponivel('a'), disponivel('b')] }, entradas: { a: [aba(1, U1), aba(2, U2), aba(3, null, true)], b: [aba(4, U1)] }, confiaveis: ['a'] });
    await m.restaurador.mudou();
    expect(m.logs).toEqual([
      ['terminais.restaurados', 'abas=3 retomadas=2'],
      ['terminais.restaurados', 'abas=1 retomadas=0'],
    ]);
    const tudo = JSON.stringify(m.logs);
    for (const proibido of [U1, U2, 'claude', 'Users', '\\']) expect(tudo).not.toContain(proibido);
  });
});

describe('com terminais.json (CA-19.4, CA-19.13)', () => {
  /** Os guardados de verdade sobre um armazém em memória: o que a partida seguinte leria. */
  function guardadosDe(abas: AbaParaGuardar[], inicial: Record<string, { abaAtiva: number | null; abas: AbaARestaurar[] }> = {}) {
    let gravado: { projetos: Record<string, { abaAtiva: number | null; abas: AbaARestaurar[] }> } = { projetos: inicial };
    const guardados = new TerminaisGuardados({
      armazem: {
        alterar: (fn) => {
          gravado = fn(gravado as never) as typeof gravado;
        },
        descarregar: () => Promise.resolve(),
        esvaziar: () => Promise.resolve(),
      },
      abas: () => abas,
      projetos: () => ['a'],
      liberado: () => true,
      congelarSessoes: () => undefined,
      descongelarSessoes: () => undefined,
      inicial: { versaoEsquema: 1, projetos: inicial as Record<string, EntradaGuardada> },
    });
    return { guardados, lido: () => gravado.projetos.a!.abas };
  }

  it('CA-19.4: a sessão limpa pelo Claude que saiu não retoma; a trocada retoma a nova', () => {
    const limpa = guardadosDe([{ numero: 1, estado: 'vivo', sessaoClaude: null, emExecucao: false }], { a: { abaAtiva: 1, abas: [aba(1, U1)] } });
    limpa.guardados.marcarRestaurado('a');
    limpa.guardados.atualizar('a');
    expect(planejarRestauracao(limpa.lido(), RETOMAR, new Set())[0]).toMatchObject({ args: ['-NoLogo'], retomada: null, faixa: null });
    const trocada = guardadosDe([{ numero: 1, estado: 'vivo', sessaoClaude: U2, emExecucao: true }], { a: { abaAtiva: 1, abas: [aba(1, U1)] } });
    trocada.guardados.marcarRestaurado('a');
    trocada.guardados.atualizar('a');
    expect(planejarRestauracao(trocada.lido(), RETOMAR, new Set())[0]!.retomada).toBe(U2);
  });

  it('CA-19.13: matar antes de os shells subirem mantém tudo; a aba retomada volta de novo na partida seguinte', () => {
    const inicial = { a: { abaAtiva: 2, abas: [aba(1, U1), aba(2, null, true)] } };
    const plano = planejarRestauracao(inicial.a.abas, RETOMAR, new Set());
    // Ainda subindo: o que estava guardado fica.
    const subindo = guardadosDe(plano.map((p) => ({ numero: p.numero, estado: 'iniciando', sessaoClaude: p.sessaoClaude, emExecucao: false })), inicial);
    subindo.guardados.marcarRestaurado('a');
    subindo.guardados.atualizar('a');
    expect(subindo.lido()).toEqual(inicial.a.abas);
    // De pé, com a sessão semeada na aba retomada (o Claude ainda não regravou o arquivo): continua guardada.
    const vivas = guardadosDe(plano.map((p) => ({ numero: p.numero, estado: 'vivo', sessaoClaude: p.sessaoClaude, emExecucao: p.retomada !== null })), inicial);
    vivas.guardados.marcarRestaurado('a');
    vivas.guardados.atualizar('a');
    expect(planejarRestauracao(vivas.lido(), RETOMAR, new Set()).map((p) => p.retomada)).toEqual([U1, null]);
  });
});
