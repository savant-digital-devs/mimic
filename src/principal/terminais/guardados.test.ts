import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pastaTemporaria } from '../../../testes/apoio/temporaria';
import { Armazem } from '../dados/armazem';
import { EsquemaTerminaisGuardados, TerminaisGuardadosPadrao, type TerminaisGuardadosDados } from '../dados/esquemas';
import { MIGRACOES_TERMINAIS, VERSAO_TERMINAIS } from '../dados/migracoes';
import { TerminaisGuardados, type AbaParaGuardar } from './guardados';

const U1 = '0b0c0d0e-1111-4222-8333-444455556666';
const U2 = '1b0c0d0e-1111-4222-8333-444455556666';

let pasta: string;
let arquivo: string;
beforeEach(() => {
  pasta = pastaTemporaria('mimic-guardados-');
  mkdirSync(pasta, { recursive: true });
  arquivo = join(pasta, 'terminais.json');
});
afterEach(() => {
  vi.useRealTimers();
  rmSync(pasta, { recursive: true, force: true });
});

const viva = (numero: number, sessaoClaude: string | null = null, emExecucao = false): AbaParaGuardar => ({ numero, estado: 'vivo', sessaoClaude, emExecucao });

/** O Armazem de verdade em disco temporário, com o supervisor e a lista de projetos de mentira. */
async function montar(opcoes: { inicial?: unknown; abas?: Record<string, AbaParaGuardar[]>; liberados?: string[]; somenteMemoria?: boolean; continuar?: boolean } = {}) {
  if (opcoes.inicial !== undefined) writeFileSync(arquivo, typeof opcoes.inicial === 'string' ? opcoes.inicial : JSON.stringify(opcoes.inicial));
  const armazem = new Armazem<TerminaisGuardadosDados>(arquivo, EsquemaTerminaisGuardados, TerminaisGuardadosPadrao, VERSAO_TERMINAIS, MIGRACOES_TERMINAIS, { atrasoMs: 20 });
  const lido = await armazem.ler();
  const estado = { abas: opcoes.abas ?? {}, liberados: new Set(opcoes.liberados ?? ['a', 'b']) };
  const congelarSessoes = vi.fn();
  const descongelarSessoes = vi.fn();
  const guardados = new TerminaisGuardados({
    armazem,
    abas: (id) => estado.abas[id] ?? [],
    projetos: () => Object.keys(estado.abas),
    liberado: (id) => estado.liberados.has(id),
    congelarSessoes,
    descongelarSessoes,
    inicial: lido.valor,
    somenteMemoria: opcoes.somenteMemoria ?? false,
    continuar: opcoes.continuar ?? true,
  });
  const noDisco = () => JSON.parse(readFileSync(arquivo, 'utf8')) as { projetos: Record<string, { abaAtiva: number | null; abas: Record<string, unknown>[] }>; [campo: string]: unknown };
  return { armazem, guardados, estado, congelarSessoes, descongelarSessoes, noDisco };
}

describe('leitura de terminais.json (R-19.1)', () => {
  it('CA-19.7: uuid inválido vira null, número repetido renumera, aba inválida sai', () => {
    const lido = EsquemaTerminaisGuardados.parse({
      versaoEsquema: 1,
      projetos: {
        a: {
          abaAtiva: 2,
          abas: [
            { numero: 1, sessaoClaude: 'x; calc', rodando: true },
            { numero: 1, sessaoClaude: U1.toUpperCase(), rodando: 'sim' },
            { numero: 2, sessaoClaude: U1, rodando: false },
            { numero: 0, sessaoClaude: null, rodando: false },
            { numero: 1000, sessaoClaude: null, rodando: false },
            { numero: 1.5, sessaoClaude: null, rodando: false },
            'lixo',
          ],
        },
      },
    });
    expect(lido.projetos.a!.abas).toEqual([
      { numero: 1, sessaoClaude: null, rodando: true },
      { numero: 3, sessaoClaude: null, rodando: false },
      { numero: 2, sessaoClaude: U1, rodando: false },
    ]);
    expect(lido.projetos.a!.abaAtiva).toBe(2);
  });

  it('abaAtiva que não está nas abas vira null; entrada que não é objeto sai', () => {
    const lido = EsquemaTerminaisGuardados.parse({ versaoEsquema: 1, projetos: { a: { abaAtiva: 7, abas: [{ numero: 1, sessaoClaude: null, rodando: false }] }, b: 'x', c: null } });
    expect(Object.keys(lido.projetos)).toEqual(['a']);
    expect(lido.projetos.a!.abaAtiva).toBeNull();
  });

  it('campo desconhecido é preservado (no arquivo, na entrada e na aba) ao gravar de novo', async () => {
    const { guardados, armazem, noDisco } = await montar({
      inicial: { versaoEsquema: 1, futuro: { x: 1 }, projetos: { a: { abaAtiva: 1, novo: 'n', abas: [{ numero: 1, sessaoClaude: null, rodando: false, titulo: 't' }] } } },
      abas: { a: [viva(1, U1, true), viva(2)] },
    });
    guardados.marcarRestaurado('a');
    guardados.atualizar('a');
    await armazem.descarregar();
    const disco = noDisco();
    expect(disco.futuro).toEqual({ x: 1 });
    expect(disco.projetos.a).toMatchObject({ abaAtiva: 1, novo: 'n' });
    expect(disco.projetos.a!.abas).toEqual([
      { numero: 1, sessaoClaude: U1, rodando: true, titulo: 't' },
      { numero: 2, sessaoClaude: null, rodando: false },
    ]);
  });
});

describe('gravação por projeto (R-19.2)', () => {
  it('CA-19.11: atualizar um projeto não muda a entrada de outro indisponível', async () => {
    const guardadaDeB = { abaAtiva: 2, abas: [{ numero: 2, sessaoClaude: U2, rodando: true }] };
    const { guardados, estado, armazem, noDisco } = await montar({
      inicial: { versaoEsquema: 1, projetos: { b: guardadaDeB } },
      abas: { a: [viva(1)], b: [] },
      liberados: ['a'],
    });
    guardados.atualizar('a');
    guardados.atualizar('b');
    estado.abas.b = [viva(5)];
    guardados.atualizar('b');
    await armazem.descarregar();
    const disco = noDisco();
    expect(disco.projetos.b).toEqual(guardadaDeB);
    expect(disco.projetos.a!.abas).toEqual([{ numero: 1, sessaoClaude: null, rodando: false }]);
  });

  it('ativar guarda o número da aba ativa; a ativa que sai das abas vira null até a interface avisar a nova', async () => {
    const { guardados, estado, armazem, noDisco } = await montar({ abas: { a: [viva(1), viva(2), viva(3)] } });
    guardados.atualizar('a');
    guardados.ativar('a', 2);
    await armazem.descarregar();
    expect(noDisco().projetos.a!.abaAtiva).toBe(2);
    estado.abas.a = [viva(1), viva(3)];
    guardados.atualizar('a');
    await armazem.descarregar();
    const depois = noDisco().projetos.a!;
    expect(depois.abas.map((aba) => aba.numero)).toEqual([1, 3]);
    expect(depois.abaAtiva).toBeNull();
    guardados.ativar('a', 3);
    await armazem.descarregar();
    expect(noDisco().projetos.a!.abaAtiva).toBe(3);
  });

  it('só o shell vivo diz o que roda e qual é a sessão: aba que caiu, encerrou ou ainda sobe mantém o que estava guardado', async () => {
    const { guardados, estado, armazem, noDisco } = await montar({ abas: { a: [viva(1, U1, true), viva(2, U2, true)] } });
    guardados.atualizar('a');
    estado.abas.a = [
      { numero: 1, estado: 'falha', sessaoClaude: null, emExecucao: false },
      { numero: 2, estado: 'encerrado', sessaoClaude: null, emExecucao: false },
      { numero: 3, estado: 'iniciando', sessaoClaude: null, emExecucao: false },
    ];
    guardados.atualizar('a');
    await armazem.descarregar();
    expect(noDisco().projetos.a!.abas).toEqual([
      { numero: 1, sessaoClaude: U1, rodando: true },
      { numero: 2, sessaoClaude: U2, rodando: true },
      { numero: 3, sessaoClaude: null, rodando: false },
    ]);
  });

  it('uuid fora do formato nunca vai ao arquivo, mesmo vindo do supervisor', async () => {
    const { guardados, armazem, noDisco } = await montar({ abas: { a: [viva(1, 'x; calc')] } });
    guardados.atualizar('a');
    await armazem.descarregar();
    expect(noDisco().projetos.a!.abas[0]).toMatchObject({ sessaoClaude: null });
  });

  it('esquecer tira só a entrada daquele projeto', async () => {
    const { guardados, armazem, noDisco } = await montar({ abas: { a: [viva(1)], b: [viva(1)] } });
    guardados.atualizar('a');
    guardados.atualizar('b');
    guardados.esquecer('a');
    await armazem.descarregar();
    expect(Object.keys(noDisco().projetos)).toEqual(['b']);
    expect(guardados.entrada('a')).toBeUndefined();
  });
});

describe('projeto ainda não restaurado (R-19.2)', () => {
  const lidas = { abaAtiva: 2, abas: [1, 2].map((numero) => ({ numero, sessaoClaude: U1, rodando: false })) };

  it('congelar com projeto disponível e não restaurado, sem terminais vivos, mantém a entrada lida', async () => {
    const { guardados, armazem, noDisco } = await montar({ inicial: { versaoEsquema: 1, projetos: { a: lidas } }, abas: { a: [] } });
    guardados.congelar('sair');
    await armazem.descarregar();
    expect(noDisco().projetos.a).toEqual(lidas);
  });

  it('aba nova em projeto não restaurado não substitui a entrada; depois de marcarRestaurado ela reflete as abas vivas', async () => {
    const { guardados, estado, armazem, noDisco } = await montar({ inicial: { versaoEsquema: 1, projetos: { a: lidas } }, abas: { a: [viva(1)] } });
    guardados.atualizar('a');
    guardados.ativar('a', 1);
    await armazem.descarregar();
    expect(noDisco().projetos.a).toEqual(lidas);
    guardados.marcarRestaurado('a');
    estado.abas.a = [viva(1), viva(2), viva(3)];
    guardados.atualizar('a');
    await armazem.descarregar();
    expect(noDisco().projetos.a!.abas.map((aba) => aba.numero)).toEqual([1, 2, 3]);
  });
});

describe('congelamento (R-19.4)', () => {
  it('CA-19.3: congela as sessões e fotografa no mesmo passo síncrono; mudanças depois não gravam', async () => {
    const { guardados, estado, armazem, congelarSessoes, noDisco } = await montar({ abas: { a: [viva(1, U1, true)] } });
    guardados.congelar('sair');
    // Síncrono: já valem, sem esperar nada.
    expect(guardados.congelado()).toBe(true);
    expect(congelarSessoes).toHaveBeenCalledTimes(1);
    expect(guardados.entrada('a')?.abas).toEqual([{ numero: 1, sessaoClaude: U1, rodando: true }]);
    // O encerramento mexe nos terminais: nada disso muda o arquivo.
    estado.abas.a = [{ numero: 1, estado: 'encerrado', sessaoClaude: null, emExecucao: false }, viva(2)];
    guardados.atualizar('a');
    guardados.ativar('a', 2);
    guardados.esquecer('a');
    guardados.congelar('reiniciar');
    await armazem.descarregar();
    expect(congelarSessoes).toHaveBeenCalledTimes(1);
    expect(noDisco().projetos.a).toEqual({ abaAtiva: null, abas: [{ numero: 1, sessaoClaude: U1, rodando: true }] });
  });

  it('a gravação do congelamento é imediata (não espera o atraso do armazém)', async () => {
    const { guardados, armazem } = await montar({ abas: { a: [viva(1)] } });
    const descarregar = vi.spyOn(armazem, 'descarregar');
    guardados.congelar('sessao-do-windows');
    expect(descarregar).toHaveBeenCalledTimes(1);
    await descarregar.mock.results[0]!.value;
    expect(readFileSync(arquivo, 'utf8')).toContain('"numero": 1');
  });

  it('CA-19.13: fechar antes de os shells subirem mantém todas as abas lidas (projeto ainda não restaurado não é regravado)', async () => {
    const lidas = { abaAtiva: 3, abas: [1, 2, 3].map((numero) => ({ numero, sessaoClaude: U1, rodando: numero === 2 })) };
    // Projeto ainda não liberado (a restauração não terminou): o supervisor tem 0 ou 1 aba, e a entrada lida fica.
    const { guardados, armazem, noDisco } = await montar({
      inicial: { versaoEsquema: 1, projetos: { a: lidas } },
      abas: { a: [{ numero: 1, estado: 'iniciando', sessaoClaude: null, emExecucao: false }] },
      liberados: [],
    });
    guardados.congelar('sair');
    await armazem.descarregar();
    expect(noDisco().projetos.a).toEqual(lidas);
  });

  it('D-314: descongelar volta a gravar, grava o estado de agora na hora e descongela as sessões; o próximo pedido congela de novo', async () => {
    const { guardados, estado, armazem, congelarSessoes, descongelarSessoes, noDisco } = await montar({ abas: { a: [viva(1, U1, true)] } });
    guardados.congelar('sessao-do-windows');
    estado.abas.a = [viva(1, U1, true), viva(2)];
    guardados.atualizar('a');
    await armazem.descarregar();
    expect(noDisco().projetos.a!.abas).toHaveLength(1);
    const descarregar = vi.spyOn(armazem, 'descarregar');
    guardados.descongelar();
    expect(guardados.congelado()).toBe(false);
    expect(descongelarSessoes).toHaveBeenCalledTimes(1);
    expect(descarregar).toHaveBeenCalledTimes(1);
    await descarregar.mock.results[0]!.value;
    expect(noDisco().projetos.a!.abas.map((aba) => aba.numero)).toEqual([1, 2]);
    estado.abas.a = [viva(2)];
    guardados.atualizar('a');
    await armazem.descarregar();
    expect(noDisco().projetos.a!.abas.map((aba) => aba.numero)).toEqual([2]);
    guardados.congelar('sair');
    expect(guardados.congelado()).toBe(true);
    expect(congelarSessoes).toHaveBeenCalledTimes(2);
    estado.abas.a = [];
    guardados.atualizar('a');
    await armazem.descarregar();
    expect(noDisco().projetos.a!.abas.map((aba) => aba.numero)).toEqual([2]);
  });

  it('descongelar sem estar congelado não faz nada', async () => {
    const { guardados, descongelarSessoes } = await montar({ abas: { a: [viva(1)] } });
    guardados.descongelar();
    expect(descongelarSessoes).not.toHaveBeenCalled();
  });
});

describe('Continuar de onde parei (R-19.8)', () => {
  const guardada = { versaoEsquema: 1, projetos: { a: { abaAtiva: 1, abas: [{ numero: 1, sessaoClaude: U1, rodando: false }] } } };

  it('CA-19.9: desligado, nada é restaurado e nenhum arquivo fica', async () => {
    const { armazem, guardados, estado } = await montar({ inicial: guardada, abas: { a: [viva(1)] } });
    await guardados.definirLigado(false);
    expect(guardados.entrada('a')).toBeUndefined();
    estado.abas.a = [viva(1), viva(2)];
    guardados.atualizar('a');
    guardados.ativar('a', 2);
    guardados.congelar('sair');
    await armazem.descarregar();
    expect(existsSync(arquivo)).toBe(false);
    expect(existsSync(`${arquivo}.bak`)).toBe(false);
  });

  it('CA-19.9: iniciado desligado, a entrada lida é ignorada', async () => {
    const { guardados } = await montar({ inicial: guardada, abas: { a: [viva(1)] }, continuar: false });
    expect(guardados.entrada('a')).toBeUndefined();
  });

  it('desligar e religar mantém a aba ativa (a avisada antes e a avisada com a opção desligada)', async () => {
    const { armazem, guardados, noDisco } = await montar({ inicial: guardada, abas: { a: [viva(1), viva(2), viva(3)] } });
    guardados.marcarRestaurado('a');
    guardados.atualizar('a');
    guardados.ativar('a', 2);
    await guardados.definirLigado(false);
    await guardados.definirLigado(true);
    expect(noDisco().projetos.a!.abaAtiva).toBe(2);
    await guardados.definirLigado(false);
    guardados.ativar('a', 3);
    await guardados.definirLigado(true);
    expect(noDisco().projetos.a!.abaAtiva).toBe(3);
    await armazem.descarregar();
  });

  it('CA-19.9: religar grava na hora as abas abertas', async () => {
    const { armazem, guardados, noDisco } = await montar({ inicial: guardada, abas: { a: [viva(1), viva(2, U2)] } });
    await guardados.definirLigado(false);
    expect(existsSync(arquivo)).toBe(false);
    await guardados.definirLigado(true);
    expect(noDisco().projetos.a!.abas).toEqual([
      { numero: 1, sessaoClaude: null, rodando: false },
      { numero: 2, sessaoClaude: U2, rodando: false },
    ]);
    await armazem.descarregar();
  });

  it('com o armazém bloqueado, desligar vale só em memória e o arquivo não é tocado', async () => {
    const novo = JSON.stringify({ versaoEsquema: 9, projetos: {} });
    const { guardados } = await montar({ inicial: novo, abas: { a: [viva(1)] }, somenteMemoria: true });
    await guardados.definirLigado(false);
    expect(readFileSync(arquivo, 'utf8')).toBe(novo);
  });
});

describe('versão mais nova ou ilegível (R-19.9)', () => {
  it('CA-19.12: arquivo ilegível: nenhuma aba restaurada e nada trava', async () => {
    const { guardados, armazem } = await montar({ inicial: '{ isto não é json', abas: { a: [viva(1)] }, somenteMemoria: true });
    expect(guardados.entrada('a')).toBeUndefined();
    guardados.atualizar('a');
    guardados.congelar('sair');
    await armazem.descarregar();
  });

  it('CA-19.12: não restaura nada (nem da cópia .v1), não apaga e não grava por cima', async () => {
    const novo = JSON.stringify({ versaoEsquema: 9, projetos: { a: { abaAtiva: 1, abas: [{ numero: 1 }] } } });
    writeFileSync(join(pasta, 'terminais.v1.json'), JSON.stringify({ versaoEsquema: 1, projetos: { a: { abaAtiva: 1, abas: [{ numero: 4, sessaoClaude: U1, rodando: true }] } } }));
    const { guardados, armazem } = await montar({ inicial: novo, abas: { a: [viva(1)] }, somenteMemoria: true });
    expect(guardados.entrada('a')).toBeUndefined();
    guardados.atualizar('a');
    guardados.congelar('sair');
    await armazem.descarregar();
    expect(readFileSync(arquivo, 'utf8')).toBe(novo);
    expect(JSON.parse(readFileSync(join(pasta, 'terminais.v1.json'), 'utf8'))).toMatchObject({ versaoEsquema: 1 });
  });
});
