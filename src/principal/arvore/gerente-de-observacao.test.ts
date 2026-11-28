import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MudancaDoProjeto, MudancaNaArvore } from '../../compartilhado/arvore/contrato';
import { caminhoEscondido } from '../../compartilhado/arvore/escondidos';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import type { EstadoDoProjeto, VisaoDosProjetos } from '../../compartilhado/projetos/visao';
import type { Assinatura, EventoDeDisco, Observador } from '../arquivos/observador';
import { registrar } from '../log/log';
import type { Relogio } from '../projetos/sonda';
import type { TipoDeUnidade } from '../projetos/tipo-de-unidade';
import { criarGerenteDeObservacao, type DependenciasDoGerente } from './gerente-de-observacao';

vi.mock('../log/log', () => ({ registrar: vi.fn(), registrarErro: vi.fn() }));

// Gerente da observação com serviço, observador e tipo de unidade falsos, e o relógio falso do Vitest injetado: nada toca o
// disco nem espera tempo real.

const relogio: Relogio = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (alca) => clearTimeout(alca as ReturnType<typeof setTimeout>),
};

/** Deixa as promessas encadeadas andarem sem avançar o relógio. */
async function esvaziar(): Promise<void> {
  for (let i = 0; i < 30; i++) await Promise.resolve();
}

interface ProjetoFalso {
  id: string;
  raiz: string;
  estado: EstadoDoProjeto;
}

function visaoDe(projetos: ProjetoFalso[]): VisaoDosProjetos {
  return {
    ativoId: projetos[0]?.id ?? null,
    workspaces: [],
    workspaceAtivoId: null,
    projetos: projetos.map((p) => ({
      id: p.id,
      pastaId: `${p.id}-pasta`,
      nome: p.id,
      cor: 'c1',
      caminho: p.raiz,
      estado: p.estado,
      motivo: null,
      interface: { visao: 'editor', arvore: { editor: true, terminal: false, dividir: false }, divisoria: null, larguraDaArvore: null, painelAberto: false, larguraDoPainel: null },
      workspaceId: 'w1',
    })),
  };
}

function servicoFalso(inicial: ProjetoFalso[]) {
  let projetos = inicial;
  const ouvintes = new Set<(visao: VisaoDosProjetos) => void>();
  const servico: DependenciasDoGerente['servico'] = {
    visao: () => visaoDe(projetos),
    aoMudar: (fn) => {
      ouvintes.add(fn);
      return () => void ouvintes.delete(fn);
    },
    raizDe: (id, pastaId) => {
      const p = projetos.find((x) => x.id === id && `${x.id}-pasta` === pastaId);
      return p && p.estado === 'disponivel' ? p.raiz : null;
    },
  };
  return {
    servico,
    ouvintes,
    mudar(novos: ProjetoFalso[]) {
      projetos = novos;
      const visao = visaoDe(novos);
      for (const fn of [...ouvintes]) fn(visao);
    },
  };
}

interface Pedido {
  raiz: string;
  aoEventos: (eventos: readonly EventoDeDisco[]) => void;
  aoErro: (erro: unknown) => void;
  cancelar: ReturnType<typeof vi.fn<() => Promise<void>>>;
  responder(resultado?: Resultado<Assinatura>): void;
}

/** Observador falso: anota cada pedido; `automatico` responde na hora com uma assinatura nova, senão o teste responde. */
function observadorFalso(opcoes: { automatico?: boolean; ordem?: string[] } = {}) {
  const pedidos: Pedido[] = [];
  const automatico = { valor: opcoes.automatico ?? true };
  const observador: Observador = {
    assinar(raiz, aoEventos, aoErro) {
      opcoes.ordem?.push(`assinar ${raiz}`);
      let resolver!: (r: Resultado<Assinatura>) => void;
      const promessa = new Promise<Resultado<Assinatura>>((r) => (resolver = r));
      const n = pedidos.length;
      const cancelar = vi.fn(() => {
        opcoes.ordem?.push(`cancelar ${n}`);
        return Promise.resolve();
      });
      const pedido: Pedido = { raiz, aoEventos, aoErro, cancelar, responder: (r) => resolver(r ?? ok({ cancelar })) };
      pedidos.push(pedido);
      if (automatico.valor) pedido.responder();
      return promessa;
    },
  };
  return { observador, pedidos, automatico };
}

const LOCAL: ProjetoFalso = { id: 'p1', raiz: 'C:\\p', estado: 'disponivel' };

function montar(
  opcoes: {
    projetos?: ProjetoFalso[];
    observador?: ReturnType<typeof observadorFalso>;
    tipo?: (chave: string) => Promise<TipoDeUnidade>;
    filtro?: (relativo: string) => boolean;
  } = {},
) {
  const servico = servicoFalso(opcoes.projetos ?? [LOCAL]);
  const obs = opcoes.observador ?? observadorFalso();
  const tipoDeUnidade = vi.fn(opcoes.tipo ?? ((chave: string) => Promise.resolve<TipoDeUnidade>(chave.startsWith('R:') ? 'rede' : 'fixa')));
  const gerente = criarGerenteDeObservacao({
    servico: servico.servico,
    observador: obs.observador,
    tipoDeUnidade,
    relogio,
    ...(opcoes.filtro ? { filtro: opcoes.filtro } : {}),
  });
  const mudancas: MudancaDoProjeto[] = [];
  gerente.aoMudar((m) => mudancas.push(m));
  const de = (projetoId: string): MudancaNaArvore[] => mudancas.filter((m) => m.projetoId === projetoId).map((m) => m.mudanca);
  return { gerente, servico, obs, tipoDeUnidade, mudancas, de };
}

const TODAS: MudancaNaArvore = { tipo: 'todas' };
const estado = (e: string): MudancaNaArvore => ({ tipo: 'observacao', estado: e } as MudancaNaArvore);

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(registrar).mockClear();
});
afterEach(() => vi.useRealTimers());

describe('CA-02.3: gerente de observação', () => {
  it('disponível local assina e fica ativa, UNC e rede ficam em consulta sem assinar, e projeto que fica indisponível cancela e fica parada', async () => {
    const UNC: ProjetoFalso = { id: 'p2', raiz: '\\\\servidor\\x', estado: 'disponivel' };
    const REDE: ProjetoFalso = { id: 'p3', raiz: 'R:\\x', estado: 'disponivel' };
    const { gerente, servico, obs, tipoDeUnidade, de, mudancas } = montar({ projetos: [LOCAL, UNC, REDE] });
    expect(gerente.estado('p1')).toBe('parada');
    gerente.iniciar();
    expect(gerente.estado('p1')).toBe('iniciando');
    await esvaziar();

    expect(gerente.estado('p1')).toBe('ativa');
    expect(de('p1')).toEqual([estado('iniciando'), estado('ativa'), TODAS]);
    expect(mudancas.find((m) => m.projetoId === 'p1')?.pastaId).toBe('p1-pasta');
    expect(obs.pedidos.map((p) => p.raiz)).toEqual(['C:\\p']);

    expect(gerente.estado('p2')).toBe('consulta');
    expect(de('p2')).toEqual([estado('consulta')]);
    // UNC nem pergunta o tipo da unidade; letra de rede pergunta e fica em consulta.
    expect(tipoDeUnidade.mock.calls.map((c) => c[0])).toEqual(['C:\\p', 'R:\\x']);
    expect(gerente.estado('p3')).toBe('consulta');
    expect(de('p3')).toEqual([estado('iniciando'), estado('consulta')]);

    servico.mudar([{ ...LOCAL, estado: 'indisponivel' }, UNC, REDE]);
    await esvaziar();
    expect(obs.pedidos[0]!.cancelar).toHaveBeenCalledTimes(1);
    expect(gerente.estado('p1')).toBe('parada');
    expect(de('p1').at(-1)).toEqual(estado('parada'));

    // Volta a disponível: assina de novo.
    servico.mudar([LOCAL, UNC, REDE]);
    await esvaziar();
    expect(gerente.estado('p1')).toBe('ativa');
    expect(obs.pedidos).toHaveLength(2);

    // Fechado (sai da visão): cancela e sai do mapa.
    servico.mudar([UNC]);
    await esvaziar();
    expect(obs.pedidos[1]!.cancelar).toHaveBeenCalledTimes(1);
    expect(gerente.estado('p1')).toBe('parada');
    expect(gerente.estado('p3')).toBe('parada');
    expect(obs.pedidos).toHaveLength(2);
  });

  it('a assinatura que volta depois de 2 s é cancelada e .git\\index alterado não emite', async () => {
    const obs = observadorFalso({ automatico: false });
    const { gerente, servico, de } = montar({ observador: obs, filtro: (r) => !caminhoEscondido(r) });
    gerente.iniciar();
    await esvaziar();
    expect(obs.pedidos).toHaveLength(1);
    // O projeto fecha enquanto a assinatura não volta; ela chega aos 2,5 s e não pode sobrar.
    await vi.advanceTimersByTimeAsync(1000);
    servico.mudar([]);
    await vi.advanceTimersByTimeAsync(1500);
    obs.pedidos[0]!.responder();
    await esvaziar();
    expect(obs.pedidos[0]!.cancelar).toHaveBeenCalledTimes(1);
    expect(de('p1')).toEqual([estado('iniciando'), estado('parada')]);
    expect(gerente.estado('p1')).toBe('parada');

    // .git\index alterado não emite; src\a.ts emite src.
    servico.mudar([LOCAL]);
    await esvaziar();
    obs.pedidos[1]!.responder();
    await esvaziar();
    expect(gerente.estado('p1')).toBe('ativa');
    const antes = de('p1').length;
    obs.pedidos[1]!.aoEventos([
      { caminho: 'C:\\p\\.git\\index', tipo: 'alterado' },
      { caminho: 'C:\\P\\.GIT\\refs\\heads\\main', tipo: 'alterado' },
    ]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(de('p1')).toHaveLength(antes);
    obs.pedidos[1]!.aoEventos([{ caminho: 'C:\\p\\src\\a.ts', tipo: 'criado' }]);
    await vi.advanceTimersByTimeAsync(150);
    expect(de('p1').slice(antes)).toEqual([{ tipo: 'pastas', pastas: ['src'] }]);
  });

  it('toda vez que a assinatura passa a ativa, na primeira e na reassinatura, emite todas', async () => {
    const { gerente, obs, de } = montar();
    gerente.iniciar();
    await esvaziar();
    expect(de('p1')).toEqual([estado('iniciando'), estado('ativa'), TODAS]);
    // Um erro do observador: relê tudo e reassina; ao ficar ativa de novo, mais um todas.
    obs.pedidos[0]!.aoErro(new Error('buffer'));
    await esvaziar();
    expect(obs.pedidos).toHaveLength(2);
    expect(obs.pedidos[0]!.cancelar).toHaveBeenCalledTimes(1);
    expect(de('p1').slice(3)).toEqual([TODAS, estado('iniciando'), estado('ativa'), TODAS]);
    // Atualizar também reassina e emite todas uma vez (a da ligação).
    await gerente.atualizar('p1');
    expect(obs.pedidos).toHaveLength(3);
    expect(de('p1').slice(7)).toEqual([estado('iniciando'), estado('ativa'), TODAS]);
  });

  it('o filtro recebe o relativo do próprio evento (não o da pasta-mãe), e evento fora da raiz é descartado', async () => {
    const vistos: string[] = [];
    const { gerente, obs, de } = montar({ filtro: (r) => (vistos.push(r), !caminhoEscondido(r)) });
    gerente.iniciar();
    await esvaziar();
    const antes = de('p1').length;
    obs.pedidos[0]!.aoEventos([
      { caminho: 'C:\\p\\a\\.git', tipo: 'removido' },
      { caminho: 'C:\\p\\.github\\ci.yml', tipo: 'alterado' },
      { caminho: 'C:\\p-outro\\x.ts', tipo: 'criado' },
      { caminho: 'C:\\p\\b\\.~mimic-0123456789abcdef.tmp', tipo: 'criado' },
    ]);
    await vi.advanceTimersByTimeAsync(150);
    expect(vistos).toEqual(['a\\.git', '.github\\ci.yml', 'b\\.~mimic-0123456789abcdef.tmp']);
    expect(de('p1').slice(antes)).toEqual([{ tipo: 'pastas', pastas: ['.github'] }]);
  });

  it('evento da própria raiz vira a raiz como pasta suja, sem passar pelo filtro', async () => {
    const filtro = vi.fn(() => false);
    const { gerente, obs, de } = montar({ filtro });
    gerente.iniciar();
    await esvaziar();
    const antes = de('p1').length;
    obs.pedidos[0]!.aoEventos([{ caminho: 'c:\\P', tipo: 'removido' }]);
    await vi.advanceTimersByTimeAsync(150);
    expect(filtro).not.toHaveBeenCalled();
    expect(de('p1').slice(antes)).toEqual([{ tipo: 'pastas', pastas: [''] }]);
  });

  it('gerações: eventos e erros de uma assinatura antiga não passam depois da reassinatura', async () => {
    const { gerente, obs, de } = montar();
    gerente.iniciar();
    await esvaziar();
    obs.pedidos[0]!.aoErro(new Error('x'));
    await esvaziar();
    const antes = de('p1').length;
    obs.pedidos[0]!.aoEventos([{ caminho: 'C:\\p\\a.ts', tipo: 'criado' }]);
    obs.pedidos[0]!.aoErro(new Error('velho'));
    obs.pedidos[0]!.aoErro(new Error('velho'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(de('p1')).toHaveLength(antes);
    expect(obs.pedidos).toHaveLength(2);
    expect(gerente.estado('p1')).toBe('ativa');
  });

  it('ligar numa raiz nova cancela a assinatura anterior antes de assinar de novo', async () => {
    const ordem: string[] = [];
    const obs = observadorFalso({ ordem });
    const { gerente, servico } = montar({ observador: obs });
    gerente.iniciar();
    await esvaziar();
    servico.mudar([{ ...LOCAL, raiz: 'C:\\q' }]);
    await esvaziar();
    expect(ordem).toEqual(['assinar C:\\p', 'cancelar 0', 'assinar C:\\q']);
    expect(gerente.estado('p1')).toBe('ativa');
    // Mesma visão de novo: nada muda.
    servico.mudar([{ ...LOCAL, raiz: 'C:\\q' }]);
    await esvaziar();
    expect(ordem).toHaveLength(3);
  });

  it('assinatura recusada deixa falhou com o log sem caminho; tipo de unidade que falha assina como local', async () => {
    const obs = observadorFalso({ automatico: false });
    const { gerente, de } = montar({ observador: obs, tipo: () => Promise.reject(new Error('wmi')) });
    gerente.iniciar();
    await esvaziar();
    expect(obs.pedidos).toHaveLength(1);
    obs.pedidos[0]!.responder(falha('TEMPO_ESGOTADO'));
    await esvaziar();
    expect(gerente.estado('p1')).toBe('falhou');
    expect(de('p1')).toEqual([estado('iniciando'), estado('falhou')]);
    expect(vi.mocked(registrar)).toHaveBeenCalledWith(expect.objectContaining({ codigo: 'arvore.observacao', dados: expect.objectContaining({ estado: 'falhou' }) }));
    expect(JSON.stringify(vi.mocked(registrar).mock.calls)).not.toContain('C:');
  });

  it('atualizar em consulta emite todas; projeto fora da visão não faz nada; ouvinte que lança não derruba os outros', async () => {
    const REDE: ProjetoFalso = { id: 'p3', raiz: 'R:\\x', estado: 'disponivel' };
    const { gerente, obs, de } = montar({ projetos: [REDE] });
    const recebidas: MudancaDoProjeto[] = [];
    gerente.aoMudar(() => {
      throw new Error('ouvinte');
    });
    const parar = gerente.aoMudar((m) => recebidas.push(m));
    gerente.iniciar();
    await esvaziar();
    await gerente.atualizar('p3');
    expect(gerente.estado('p3')).toBe('consulta');
    expect(de('p3').at(-1)).toEqual(TODAS);
    expect(obs.pedidos).toHaveLength(0);
    await gerente.atualizar('nao-existe');
    expect(gerente.estado('nao-existe')).toBe('parada');
    expect(recebidas.length).toBeGreaterThan(0);
    parar();
    const quantas = recebidas.length;
    await gerente.atualizar('p3');
    expect(recebidas).toHaveLength(quantas);
  });

  it('encerrar espera a ligação em andamento (e cancela a assinatura que chega depois), devolve a mesma promessa e cala tudo', async () => {
    const obs = observadorFalso({ automatico: false });
    const { gerente, servico, de } = montar({ observador: obs });
    gerente.iniciar();
    await esvaziar();
    let terminou = false;
    const primeira = gerente.encerrar();
    const segunda = gerente.encerrar();
    expect(segunda).toBe(primeira);
    void primeira.then(() => (terminou = true));
    await vi.advanceTimersByTimeAsync(3000);
    expect(terminou).toBe(false);
    obs.pedidos[0]!.responder();
    await esvaziar();
    expect(terminou).toBe(true);
    expect(obs.pedidos[0]!.cancelar).toHaveBeenCalledTimes(1);
    const antes = de('p1').length;
    // Depois de encerrar: o serviço não é mais ouvido e nada é emitido.
    expect(servico.ouvintes.size).toBe(0);
    servico.mudar([LOCAL, { id: 'p9', raiz: 'C:\\z', estado: 'disponivel' }]);
    await gerente.atualizar('p1');
    gerente.iniciar();
    await esvaziar();
    expect(obs.pedidos).toHaveLength(1);
    expect(de('p1')).toHaveLength(antes);
    expect(gerente.estado('p1')).toBe('parada');
  });

  it('encerrar cancela as assinaturas ativas', async () => {
    const { gerente, obs } = montar({ projetos: [LOCAL, { id: 'p2', raiz: 'D:\\q', estado: 'disponivel' }] });
    gerente.iniciar();
    await esvaziar();
    expect(obs.pedidos).toHaveLength(2);
    await gerente.encerrar();
    expect(obs.pedidos.map((p) => p.cancelar.mock.calls.length)).toEqual([1, 1]);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('CA-02.10: gerente de observação', () => {
  it('três erros em 60 s deixam a observação falhou, dois erros e o terceiro aos 61 s continuam ativa, e atualizar em falhou reassina e emite todas', async () => {
    const ultimo = (obs: ReturnType<typeof observadorFalso>) => obs.pedidos.at(-1)!;

    // Três erros em 60 s: falhou, sem reassinar.
    {
      const { gerente, obs, de } = montar();
      gerente.iniciar();
      await esvaziar();
      ultimo(obs).aoErro(new Error('1'));
      await esvaziar();
      await vi.advanceTimersByTimeAsync(20_000);
      ultimo(obs).aoErro(new Error('2'));
      await esvaziar();
      await vi.advanceTimersByTimeAsync(39_000);
      expect(gerente.estado('p1')).toBe('ativa');
      const pedidosAntes = obs.pedidos.length;
      ultimo(obs).aoErro(new Error('3'));
      await esvaziar();
      expect(gerente.estado('p1')).toBe('falhou');
      expect(de('p1').at(-1)).toEqual(estado('falhou'));
      expect(obs.pedidos).toHaveLength(pedidosAntes);
      expect(ultimo(obs).cancelar).toHaveBeenCalledTimes(1);
      expect(vi.mocked(registrar)).toHaveBeenCalledWith({ nivel: 'aviso', origem: 'arvore', codigo: 'arvore.observacao', dados: { estado: 'falhou', tentativa: 3 } });

      // Atualizar em falhou: reassina e emite todas.
      const antes = de('p1').length;
      await gerente.atualizar('p1');
      expect(obs.pedidos).toHaveLength(pedidosAntes + 1);
      expect(gerente.estado('p1')).toBe('ativa');
      expect(de('p1').slice(antes)).toEqual([estado('iniciando'), estado('ativa'), TODAS]);
      // Os erros foram zerados: dois erros novos não derrubam.
      ultimo(obs).aoErro(new Error('a'));
      await esvaziar();
      ultimo(obs).aoErro(new Error('b'));
      await esvaziar();
      expect(gerente.estado('p1')).toBe('ativa');
      await gerente.encerrar();
    }

    // Dois erros e o terceiro aos 61 s do primeiro: o primeiro já saiu da conta.
    {
      const { gerente, obs } = montar();
      gerente.iniciar();
      await esvaziar();
      ultimo(obs).aoErro(new Error('1'));
      await esvaziar();
      await vi.advanceTimersByTimeAsync(30_000);
      ultimo(obs).aoErro(new Error('2'));
      await esvaziar();
      await vi.advanceTimersByTimeAsync(31_000);
      ultimo(obs).aoErro(new Error('3'));
      await esvaziar();
      expect(gerente.estado('p1')).toBe('ativa');
      expect(obs.pedidos).toHaveLength(4);
      // Mais um aos 62 s: o segundo, o terceiro e este caem nos mesmos 60 s.
      await vi.advanceTimersByTimeAsync(1_000);
      ultimo(obs).aoErro(new Error('4'));
      await esvaziar();
      expect(gerente.estado('p1')).toBe('falhou');
      await gerente.encerrar();
    }
  });
});
