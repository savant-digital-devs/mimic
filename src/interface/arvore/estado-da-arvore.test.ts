import { describe, expect, it, vi } from 'vitest';
import {
  INTERVALO_DA_CONSULTA_MS,
  LIMITE_DE_PASTAS_POR_CONSULTA,
  type EstadoDaObservacao,
  type LinkDoItem,
  type ListagemDaPasta,
  type MudancaDoProjeto,
  type MudancaNaArvore,
  type TipoDeItem,
} from '../../compartilhado/arvore/contrato';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import { criarEstadoDaArvore, type Relogio } from './estado-da-arvore';
import type { PortaDaArvore } from './porta-da-arvore';

// Plano 04, tarefa 6 (dívida D-143): o armazém da árvore sobre uma porta falsa e um relógio falso. Cada leitura pedida fica
// pendente até o teste responder; o relógio só anda quando o teste manda.

/** Listagem a partir de nomes: `nome/` é pasta; `nome@nao-conferido/` é pasta com a marca de link. */
function lista(nomes: string[], total = nomes.length): ListagemDaPasta {
  const saida: ListagemDaPasta = { total, nomes: [], tipos: [], links: [] };
  for (const bruto of nomes) {
    const pasta = bruto.endsWith('/');
    const [nome, link] = (pasta ? bruto.slice(0, -1) : bruto).split('@') as [string, LinkDoItem | undefined];
    saida.nomes.push(nome);
    saida.tipos.push((pasta ? 'pasta' : 'arquivo') satisfies TipoDeItem);
    saida.links.push(link ?? 'nao');
  }
  return saida;
}

interface Pedido {
  projetoId: string;
  pastaId: string;
  relativo: string;
  responder(resposta: Resultado<ListagemDaPasta>): void;
  rejeitar(): void;
}

function portaFalsa() {
  const pendentes: Pedido[] = [];
  const pedidos: string[] = [];
  const ouvintes = new Set<(m: MudancaDoProjeto) => void>();
  let observacao: () => Promise<Resultado<{ estado: EstadoDaObservacao }>> = async () => ok({ estado: 'ativa' });
  const porta = {
    listarPasta: vi.fn(
      (e: { projetoId: string; pastaId: string; relativo: string }) =>
        new Promise<Resultado<ListagemDaPasta>>((resolve, reject) => {
          pedidos.push(e.relativo);
          pendentes.push({ ...e, responder: resolve, rejeitar: () => reject(new Error('canal')) });
        }),
    ),
    atualizar: vi.fn(async (): Promise<Resultado<null>> => ok(null)),
    estadoDaObservacao: vi.fn(() => observacao()),
    aoMudar(ouvinte: (m: MudancaDoProjeto) => void) {
      ouvintes.add(ouvinte);
      return () => {
        ouvintes.delete(ouvinte);
      };
    },
  } satisfies PortaDaArvore;
  const tirar = (relativo: string, projetoId?: string): Pedido => {
    const i = pendentes.findIndex((p) => p.relativo === relativo && (projetoId === undefined || p.projetoId === projetoId));
    if (i === -1) throw new Error(`nenhuma leitura pendente de "${relativo}"; pendentes: ${pendentes.map((p) => p.relativo).join(', ')}`);
    return pendentes.splice(i, 1)[0]!;
  };
  return {
    porta,
    pendentes,
    /** Relativos pedidos, na ordem, desde o último `limpar`. */
    pedidos,
    limpar: () => pedidos.splice(0),
    ouvintes: () => ouvintes.size,
    trocarObservacao: (f: typeof observacao) => (observacao = f),
    /** Responde a leitura pendente mais antiga desta pasta e espera as reações. */
    async responder(relativo: string, resposta: Resultado<ListagemDaPasta> | ListagemDaPasta, projetoId?: string) {
      tirar(relativo, projetoId).responder('ok' in resposta ? resposta : ok(resposta));
      await esvaziar();
    },
    async rejeitar(relativo: string) {
      tirar(relativo).rejeitar();
      await esvaziar();
    },
    async mudou(projetoId: string, pastaId: string, mudanca: MudancaNaArvore) {
      for (const ouvinte of [...ouvintes]) ouvinte({ projetoId, pastaId, mudanca });
      await esvaziar();
    },
  };
}

/** Deixa correr as reações das promessas já resolvidas (só microtarefas: nada de tempo real). */
async function esvaziar(): Promise<void> {
  for (let i = 0; i < 30; i++) await Promise.resolve();
}

function relogioFalso() {
  let agora = 1_000;
  const intervalos: Array<{ ms: number; f: () => void; ativo: boolean }> = [];
  const relogio: Relogio = {
    agora: () => agora,
    aCada(ms, f) {
      const intervalo = { ms, f, ativo: true };
      intervalos.push(intervalo);
      return () => {
        intervalo.ativo = false;
      };
    },
  };
  return {
    relogio,
    ativos: () => intervalos.filter((i) => i.ativo),
    async avancar(ms: number) {
      agora += ms;
      for (const i of intervalos.filter((x) => x.ativo && x.ms <= ms)) i.f();
      await esvaziar();
    },
  };
}

const P = { id: 'p1', pastaId: 'f1' };
const Q = { id: 'p2', pastaId: 'f2' };

function montar() {
  const falsa = portaFalsa();
  const relogio = relogioFalso();
  const estado = criarEstadoDaArvore(falsa.porta, relogio.relogio);
  return { ...falsa, ...relogio, estado };
}

/** Entra no projeto e responde a raiz. */
async function entrarCom(m: ReturnType<typeof montar>, raiz: ListagemDaPasta, projeto = P) {
  m.estado.entrar(projeto);
  await m.responder('', raiz, projeto.id);
}

describe('CA-02.2: estado da árvore', () => {
  it('abrir src lê src uma vez e fechar e abrir lê de novo', async () => {
    const m = montar();
    await entrarCom(m, lista(['src/', 'b.ts']));
    m.limpar();
    m.estado.abrir(P.id, 'src');
    m.estado.abrir(P.id, 'src');
    expect(m.pedidos).toEqual(['src']);
    expect(m.estado.retrato(P.id).leituras.get('src')).toMatchObject({ tipo: 'lendo', anterior: null });
    await m.responder('src', lista(['a.ts']));
    expect(m.estado.retrato(P.id).leituras.get('src')).toEqual({ tipo: 'lida', listagem: lista(['a.ts']) });
    expect(m.pedidos).toEqual(['src']);

    m.estado.fechar(P.id, 'src');
    expect(m.estado.retrato(P.id).abertas.has('src')).toBe(false);
    expect(m.estado.retrato(P.id).leituras.has('src')).toBe(false);
    m.estado.abrir(P.id, 'src');
    expect(m.pedidos).toEqual(['src', 'src']);
    await m.responder('src', lista(['a.ts', 'c.ts']));
    expect(m.estado.retrato(P.id).leituras.get('src')).toEqual({ tipo: 'lida', listagem: lista(['a.ts', 'c.ts']) });
  });
});

describe('CA-02.3: estado da árvore', () => {
  it('a resposta velha é descartada, dois arvore.mudou durante uma leitura geram uma leitura a mais, todas relista só as abertas e mudança de projeto que não é o ativo não lê', async () => {
    const m = montar();
    await entrarCom(m, lista(['src/', 'lib/', 'b.ts']));

    // Resposta velha: a primeira leitura de src chega depois da segunda (a pasta foi fechada e aberta no meio).
    m.estado.abrir(P.id, 'src');
    m.estado.fechar(P.id, 'src');
    m.estado.abrir(P.id, 'src');
    const [velha, nova] = m.pendentes.filter((p) => p.relativo === 'src');
    nova!.responder(ok(lista(['novo.ts'])));
    await esvaziar();
    velha!.responder(ok(lista(['velho.ts'])));
    await esvaziar();
    m.pendentes.splice(0);
    expect(m.estado.retrato(P.id).leituras.get('src')).toEqual({ tipo: 'lida', listagem: lista(['novo.ts']) });

    // Dois `arvore.mudou` para src durante uma leitura: uma leitura a mais no fim, não duas.
    m.limpar();
    await m.mudou(P.id, P.pastaId, { tipo: 'pastas', pastas: ['src'] });
    await m.mudou(P.id, P.pastaId, { tipo: 'pastas', pastas: ['src'] });
    await m.mudou(P.id, P.pastaId, { tipo: 'pastas', pastas: ['src'] });
    expect(m.pedidos).toEqual(['src']);
    await m.responder('src', lista(['novo.ts', 'x.ts']));
    expect(m.pedidos).toEqual(['src', 'src']);
    await m.responder('src', lista(['novo.ts', 'x.ts', 'y.ts']));
    expect(m.pedidos).toEqual(['src', 'src']);
    expect(m.pendentes).toHaveLength(0);

    // `todas`: só as abertas (a raiz e src; lib está fechada).
    m.limpar();
    await m.mudou(P.id, P.pastaId, { tipo: 'todas' });
    expect([...m.pedidos].sort()).toEqual(['', 'src']);
    await m.responder('', lista(['src/', 'lib/', 'b.ts']));
    await m.responder('src', lista(['novo.ts']));

    // `pastas` com uma pasta fechada não lê.
    m.limpar();
    await m.mudou(P.id, P.pastaId, { tipo: 'pastas', pastas: ['lib'] });
    expect(m.pedidos).toEqual([]);

    // Outro projeto ativo: a mudança de p1 não lê nada; e a de p2 com outra pastaId também não.
    await entrarCom(m, lista(['z.ts']), Q);
    m.limpar();
    await m.mudou(P.id, P.pastaId, { tipo: 'pastas', pastas: ['', 'src'] });
    await m.mudou(P.id, P.pastaId, { tipo: 'todas' });
    await m.mudou(Q.id, 'outra', { tipo: 'todas' });
    expect(m.pedidos).toEqual([]);
    await m.mudou(Q.id, Q.pastaId, { tipo: 'todas' });
    expect(m.pedidos).toEqual(['']);
  });

  it('em consulta, 40 pastas abertas dão 32 lidas por rodada, as mais rasas primeiro, e esquecer para o relógio', async () => {
    const m = montar();
    // Raiz com 26 pastas; as 13 primeiras têm `x` aberta dentro: 1 + 26 + 13 = 40 abertas.
    const nivel1 = Array.from({ length: 26 }, (_, i) => `d${String(i).padStart(2, '0')}`);
    const conteudo = (relativo: string): ListagemDaPasta => {
      if (relativo === '') return lista(nivel1.map((n) => `${n}/`));
      const indice = nivel1.indexOf(relativo);
      return indice !== -1 && indice < 13 ? lista(['x/']) : lista([]);
    };
    await entrarCom(m, conteudo(''));
    for (const nome of nivel1) {
      m.estado.abrir(P.id, nome);
      await m.responder(nome, conteudo(nome));
    }
    for (const nome of nivel1.slice(0, 13)) {
      m.estado.abrir(P.id, `${nome}\\x`);
      await m.responder(`${nome}\\x`, conteudo(`${nome}\\x`));
    }
    expect(m.estado.retrato(P.id).abertas.size).toBe(40);

    // Sem `consulta`, o relógio não anda.
    expect(m.ativos()).toHaveLength(0);
    await m.mudou(P.id, P.pastaId, { tipo: 'observacao', estado: 'consulta' });
    expect(m.ativos().map((i) => i.ms)).toEqual([INTERVALO_DA_CONSULTA_MS]);
    expect(m.estado.retrato(P.id).observacao).toBe('consulta');

    m.limpar();
    await m.avancar(INTERVALO_DA_CONSULTA_MS);
    let lidas = 0;
    while (m.pendentes.length > 0) {
      // Uma por vez: nunca duas leituras da rodada ao mesmo tempo.
      expect(m.pendentes).toHaveLength(1);
      // Um tique no meio da rodada não abre outra (sem sobreposição).
      if (lidas === 3) await m.avancar(INTERVALO_DA_CONSULTA_MS);
      const relativo = m.pendentes[0]!.relativo;
      await m.responder(relativo, conteudo(relativo));
      lidas++;
    }
    expect(lidas).toBe(LIMITE_DE_PASTAS_POR_CONSULTA);
    expect(m.pedidos).toHaveLength(32);
    expect(m.pedidos[0]).toBe('');
    expect(m.pedidos.slice(1, 27).sort()).toEqual(nivel1);
    expect(m.pedidos.slice(27).every((r) => r.endsWith('\\x'))).toBe(true);

    // A rodada seguinte começa de novo pela raiz.
    m.limpar();
    await m.avancar(INTERVALO_DA_CONSULTA_MS);
    expect(m.pedidos).toEqual(['']);

    m.estado.esquecer(P.id);
    expect(m.ativos()).toHaveLength(0);
    m.pendentes.splice(0);
    m.limpar();
    await m.avancar(INTERVALO_DA_CONSULTA_MS);
    expect(m.pedidos).toEqual([]);
  });
});

describe('CA-C.4: estado da árvore', () => {
  it('entrar de volta relista as abertas e mantém abertas, selecionado e rolagem', async () => {
    const m = montar();
    await entrarCom(m, lista(['a/', 'b.ts']));
    m.estado.abrir(P.id, 'a');
    await m.responder('a', lista(['b/']));
    m.estado.abrir(P.id, 'a\\b');
    await m.responder('a\\b', lista(['c.ts']));
    m.estado.selecionar(P.id, 'a\\b\\c.ts');
    m.estado.guardarRolagem(P.id, 120);

    await entrarCom(m, lista(['z.ts']), Q);
    m.limpar();
    m.estado.entrar(P);
    expect(m.pedidos).toEqual(['', 'a', 'a\\b']);
    const durante = m.estado.retrato(P.id);
    expect([...durante.abertas].sort()).toEqual(['', 'a', 'a\\b']);
    expect(durante.selecionado).toBe('a\\b\\c.ts');
    expect(durante.rolagem).toBe(120);
    // Durante a releitura a listagem anterior continua (sem piscar).
    expect(durante.leituras.get('a')).toMatchObject({ tipo: 'lendo', anterior: lista(['b/']) });

    await m.responder('', lista(['a/', 'b.ts']));
    await m.responder('a', lista(['b/']));
    await m.responder('a\\b', lista(['c.ts']));
    const depois = m.estado.retrato(P.id);
    expect([...depois.abertas].sort()).toEqual(['', 'a', 'a\\b']);
    expect(depois.selecionado).toBe('a\\b\\c.ts');
    expect(depois.rolagem).toBe(120);
  });

  it('Src no lugar de src na listagem da raiz mantém a pasta aberta com o nome novo, e NAO_ENCONTRADO numa subpasta a tira das abertas', async () => {
    const m = montar();
    await entrarCom(m, lista(['lib/', 'src/']));
    m.estado.abrir(P.id, 'src');
    await m.responder('src', lista(['app/']));
    m.estado.abrir(P.id, 'src\\app');
    await m.responder('src\\app', lista(['x.ts']));
    m.estado.selecionar(P.id, 'src\\app\\x.ts');

    m.limpar();
    await m.mudou(P.id, P.pastaId, { tipo: 'pastas', pastas: [''] });
    await m.responder('', lista(['lib/', 'Src/']));
    const r = m.estado.retrato(P.id);
    expect([...r.abertas].sort()).toEqual(['', 'Src', 'Src\\app']);
    expect(r.selecionado).toBe('Src\\app\\x.ts');
    expect(r.leituras.get('Src\\app')).toEqual({ tipo: 'lida', listagem: lista(['x.ts']) });
    expect(r.leituras.has('src')).toBe(false);
    expect(m.pedidos).toEqual(['']);

    // NAO_ENCONTRADO numa subpasta: sai de `abertas` com as de baixo e a mãe é relida.
    m.estado.abrir(P.id, 'lib');
    m.limpar();
    await m.responder('lib', falha('NAO_ENCONTRADO'));
    expect(m.estado.retrato(P.id).abertas.has('lib')).toBe(false);
    expect(m.estado.retrato(P.id).leituras.has('lib')).toBe(false);
    expect(m.pedidos).toEqual(['']);
  });
});

describe('estado da árvore', () => {
  it('sair para a consulta e deixa o projeto lembrado; entrar de novo religa o relógio', async () => {
    const m = montar();
    await entrarCom(m, lista(['a/']));
    await m.mudou(P.id, P.pastaId, { tipo: 'observacao', estado: 'consulta' });
    expect(m.ativos()).toHaveLength(1);
    m.estado.abrir(P.id, 'a');
    await m.responder('a', lista([]));
    m.estado.sair();
    expect(m.ativos()).toHaveLength(0);
    expect(m.estado.retrato(P.id).abertas.has('a')).toBe(true);
    // Sem projeto ativo, mudança do disco não lê.
    m.limpar();
    await m.mudou(P.id, P.pastaId, { tipo: 'todas' });
    expect(m.pedidos).toEqual([]);
    m.estado.entrar(P);
    expect(m.ativos()).toHaveLength(1);
    expect(m.pedidos).toEqual(['', 'a']);
  });

  it('alternar abre a pasta fechada e fecha a aberta; a raiz nunca fecha', async () => {
    const m = montar();
    await entrarCom(m, lista(['a/']));
    m.estado.alternar(P.id, 'a');
    expect(m.estado.retrato(P.id).abertas.has('a')).toBe(true);
    m.estado.alternar(P.id, 'a');
    expect(m.estado.retrato(P.id).abertas.has('a')).toBe(false);
    m.estado.alternar(P.id, '');
    m.estado.fechar(P.id, '');
    expect(m.estado.retrato(P.id).abertas.has('')).toBe(true);
  });

  it('a leitura marca lendo com o instante do relógio e guarda a listagem anterior na releitura', async () => {
    const m = montar();
    m.estado.entrar(P);
    expect(m.estado.retrato(P.id).leituras.get('')).toEqual({ tipo: 'lendo', desde: 1_000, anterior: null });
    await m.responder('', lista(['a.ts']));
    await m.avancar(500);
    await m.mudou(P.id, P.pastaId, { tipo: 'pastas', pastas: [''] });
    expect(m.estado.retrato(P.id).leituras.get('')).toEqual({ tipo: 'lendo', desde: 1_500, anterior: lista(['a.ts']) });
  });

  it('pastas relê só a pasta aberta e visível, e a subpasta aberta volta a ser lida quando a mãe reabre', async () => {
    const m = montar();
    await entrarCom(m, lista(['src/', 'lib/']));
    m.estado.abrir(P.id, 'src');
    await m.responder('src', lista(['a/']));
    m.estado.abrir(P.id, 'src\\a');
    await m.responder('src\\a', lista([]));
    m.estado.fechar(P.id, 'src');
    // `src\a` continua aberta, mas não é visível; `lib` não está aberta.
    expect(m.estado.retrato(P.id).abertas.has('src\\a')).toBe(true);
    expect(m.estado.retrato(P.id).leituras.has('src\\a')).toBe(false);
    m.limpar();
    await m.mudou(P.id, P.pastaId, { tipo: 'pastas', pastas: ['src\\a', 'lib', 'src'] });
    expect(m.pedidos).toEqual([]);
    m.estado.abrir(P.id, 'src');
    expect(m.pedidos).toEqual(['src', 'src\\a']);
  });

  it('pasta aberta que some da listagem completa da mãe sai de abertas com as de baixo e a seleção nela sai', async () => {
    const m = montar();
    await entrarCom(m, lista(['a/', 'b.ts']));
    m.estado.abrir(P.id, 'a');
    await m.responder('a', lista(['c/']));
    m.estado.abrir(P.id, 'a\\c');
    await m.responder('a\\c', lista(['x.ts']));
    m.estado.selecionar(P.id, 'a\\c\\x.ts');
    await m.mudou(P.id, P.pastaId, { tipo: 'pastas', pastas: [''] });
    await m.responder('', lista(['b.ts']));
    const r = m.estado.retrato(P.id);
    expect([...r.abertas]).toEqual(['']);
    expect([...r.leituras.keys()]).toEqual(['']);
    expect(r.selecionado).toBeNull();
  });

  it('o arquivo selecionado que some da listagem completa da mãe tira a seleção; o que continua fica', async () => {
    const m = montar();
    await entrarCom(m, lista(['a.ts', 'b.ts']));
    m.estado.selecionar(P.id, 'b.ts');
    await m.mudou(P.id, P.pastaId, { tipo: 'pastas', pastas: [''] });
    await m.responder('', lista(['b.ts', 'c.ts']));
    expect(m.estado.retrato(P.id).selecionado).toBe('b.ts');
    await m.mudou(P.id, P.pastaId, { tipo: 'pastas', pastas: [''] });
    await m.responder('', lista(['c.ts']));
    expect(m.estado.retrato(P.id).selecionado).toBeNull();
  });

  it('o arquivo selecionado que muda só de caixa na mãe relida continua selecionado com o nome novo', async () => {
    const m = montar();
    await entrarCom(m, lista(['src/', 'Escolhido.ts']));
    m.estado.abrir(P.id, 'src');
    await m.responder('src', lista(['Dentro.ts']));
    m.estado.selecionar(P.id, 'src\\Dentro.ts');
    await m.mudou(P.id, P.pastaId, { tipo: 'pastas', pastas: ['src'] });
    await m.responder('src', lista(['dentro.ts']));
    expect(m.estado.retrato(P.id).selecionado).toBe('src\\dentro.ts');
    m.estado.selecionar(P.id, 'Escolhido.ts');
    await m.mudou(P.id, P.pastaId, { tipo: 'pastas', pastas: [''] });
    await m.responder('', lista(['src/', 'escolhido.ts']));
    expect(m.estado.retrato(P.id).selecionado).toBe('escolhido.ts');
  });

  it('listagem cortada pelo teto não tira pasta aberta nem seleção que não vieram nela', async () => {
    const m = montar();
    await entrarCom(m, lista(['a/', 'b.ts']));
    m.estado.abrir(P.id, 'a');
    await m.responder('a', lista([]));
    m.estado.selecionar(P.id, 'b.ts');
    await m.mudou(P.id, P.pastaId, { tipo: 'pastas', pastas: [''] });
    // `total` 5 com 1 nome: os ausentes podem estar além do corte.
    await m.responder('', lista(['c.ts'], 5));
    const r = m.estado.retrato(P.id);
    expect(r.abertas.has('a')).toBe(true);
    expect(r.selecionado).toBe('b.ts');
  });

  it('troca só de caixa não acontece quando o nome novo já está aberto, e pasta que virou link quebrado sai', async () => {
    const m = montar();
    await entrarCom(m, lista(['a/', 'b/']));
    m.estado.abrir(P.id, 'a');
    await m.responder('a', lista([]));
    m.estado.abrir(P.id, 'b');
    await m.responder('b', lista([]));
    await m.mudou(P.id, P.pastaId, { tipo: 'pastas', pastas: [''] });
    const quebrado = lista(['a/', 'b/']);
    quebrado.links[1] = 'quebrado';
    await m.responder('', quebrado);
    expect([...m.estado.retrato(P.id).abertas].sort()).toEqual(['', 'a']);

    // `src` e `SRC` abertas; a raiz relida só com `SRC`: `src` não é renomeada por cima da outra, sai.
    await m.mudou(P.id, P.pastaId, { tipo: 'pastas', pastas: [''] });
    await m.responder('', lista(['a/', 'src/', 'SRC/']));
    m.estado.abrir(P.id, 'src');
    await m.responder('src', lista([]));
    m.estado.abrir(P.id, 'SRC');
    await m.responder('SRC', lista(['z.ts']));
    await m.mudou(P.id, P.pastaId, { tipo: 'pastas', pastas: [''] });
    await m.responder('', lista(['a/', 'SRC/']));
    const r = m.estado.retrato(P.id);
    expect([...r.abertas].sort()).toEqual(['', 'SRC', 'a']);
    expect(r.leituras.get('SRC')).toEqual({ tipo: 'lida', listagem: lista(['z.ts']) });
  });

  it('link nao-conferido que dá NAO_ENCONTRADO ao abrir fica aberto com a linha de erro e não relê a mãe', async () => {
    const m = montar();
    await entrarCom(m, lista(['lnk@nao-conferido/']));
    m.estado.abrir(P.id, 'lnk');
    m.limpar();
    await m.responder('lnk', falha('NAO_ENCONTRADO'));
    const r = m.estado.retrato(P.id);
    expect(r.abertas.has('lnk')).toBe(true);
    expect(r.leituras.get('lnk')).toEqual({ tipo: 'erro', codigo: 'NAO_ENCONTRADO' });
    expect(m.pedidos).toEqual([]);
  });

  it('erro de leitura fica na pasta, a raiz com NAO_ENCONTRADO não sai e o canal que rejeita vale INESPERADO', async () => {
    const m = montar();
    m.estado.entrar(P);
    await m.responder('', falha('NAO_ENCONTRADO'));
    expect(m.estado.retrato(P.id).leituras.get('')).toEqual({ tipo: 'erro', codigo: 'NAO_ENCONTRADO' });
    await m.mudou(P.id, P.pastaId, { tipo: 'pastas', pastas: [''] });
    await m.responder('', lista(['a/']));
    m.estado.abrir(P.id, 'a');
    await m.responder('a', falha('ACESSO_NEGADO'));
    expect(m.estado.retrato(P.id).leituras.get('a')).toEqual({ tipo: 'erro', codigo: 'ACESSO_NEGADO' });
    m.estado.fechar(P.id, 'a');
    m.estado.abrir(P.id, 'a');
    await m.rejeitar('a');
    expect(m.estado.retrato(P.id).leituras.get('a')).toEqual({ tipo: 'erro', codigo: 'INESPERADO' });
  });

  it('atualizar chama a porta e, com sucesso e o projeto ativo, relista as abertas; com erro não lê', async () => {
    const m = montar();
    await entrarCom(m, lista(['a/']));
    m.estado.abrir(P.id, 'a');
    await m.responder('a', lista([]));
    m.limpar();
    await m.estado.atualizar(P.id);
    expect(m.porta.atualizar).toHaveBeenCalledWith({ projetoId: P.id, pastaId: P.pastaId });
    expect(m.pedidos).toEqual(['', 'a']);
    await m.responder('', lista(['a/']));
    await m.responder('a', lista([]));
    m.limpar();
    m.porta.atualizar.mockResolvedValueOnce(falha('INESPERADO'));
    await m.estado.atualizar(P.id);
    m.porta.atualizar.mockRejectedValueOnce(new Error('canal'));
    await m.estado.atualizar(P.id);
    await m.estado.atualizar('desconhecido');
    expect(m.pedidos).toEqual([]);
  });

  it('o estado da observação pedido antes de um evento de observação é descartado', async () => {
    const m = montar();
    let responder!: (r: Resultado<{ estado: EstadoDaObservacao }>) => void;
    m.trocarObservacao(() => new Promise((r) => (responder = r)));
    m.estado.entrar(P);
    expect(m.porta.estadoDaObservacao).toHaveBeenCalledWith({ projetoId: P.id, pastaId: P.pastaId });
    expect(m.estado.retrato(P.id).observacao).toBe('iniciando');
    await m.mudou(P.id, P.pastaId, { tipo: 'observacao', estado: 'falhou' });
    responder(ok({ estado: 'ativa' }));
    await esvaziar();
    expect(m.estado.retrato(P.id).observacao).toBe('falhou');
  });

  it('esquecer apaga o projeto, avisa os assinantes e a resposta de uma leitura em curso dele é descartada', async () => {
    const m = montar();
    await entrarCom(m, lista(['a/']));
    m.estado.abrir(P.id, 'a');
    const ouvinte = vi.fn();
    m.estado.assinar(ouvinte);
    m.estado.esquecer(P.id);
    expect(ouvinte).toHaveBeenCalledTimes(1);
    const vazio = m.estado.retrato(P.id);
    expect([...vazio.abertas]).toEqual(['']);
    expect(vazio.leituras.size).toBe(0);
    expect(vazio.observacao).toBe('iniciando');
    await m.responder('a', lista(['x.ts']));
    expect(ouvinte).toHaveBeenCalledTimes(1);
    expect(m.estado.retrato(P.id).leituras.size).toBe(0);
    // Entrar de novo começa do zero.
    m.limpar();
    m.estado.entrar(P);
    expect(m.pedidos).toEqual(['']);
  });

  it('trocar a pasta do projeto começa do zero e descarta a resposta da pasta antiga', async () => {
    const m = montar();
    await entrarCom(m, lista(['a/']));
    m.estado.abrir(P.id, 'a');
    m.estado.entrar({ id: P.id, pastaId: 'f9' });
    await m.responder('a', lista(['x.ts']));
    const r = m.estado.retrato(P.id);
    expect([...r.abertas]).toEqual(['']);
    expect(r.leituras.has('a')).toBe(false);
  });

  it('encerrar cancela a assinatura de arvore.mudou e para o relógio', async () => {
    const m = montar();
    expect(m.ouvintes()).toBe(1);
    await entrarCom(m, lista([]));
    await m.mudou(P.id, P.pastaId, { tipo: 'observacao', estado: 'consulta' });
    expect(m.ativos()).toHaveLength(1);
    m.estado.encerrar();
    expect(m.ouvintes()).toBe(0);
    expect(m.ativos()).toHaveLength(0);
  });

  it('o retrato só troca de identidade quando o projeto muda, e a seleção não troca abertas nem leituras', async () => {
    const m = montar();
    await entrarCom(m, lista(['a.ts', 'b.ts']));
    const primeiro = m.estado.retrato(P.id);
    expect(m.estado.retrato(P.id)).toBe(primeiro);
    m.estado.selecionar(P.id, 'a.ts');
    const segundo = m.estado.retrato(P.id);
    expect(segundo).not.toBe(primeiro);
    expect(segundo.abertas).toBe(primeiro.abertas);
    expect(segundo.leituras).toBe(primeiro.leituras);
    // Selecionar o mesmo de novo não muda nada.
    m.estado.selecionar(P.id, 'a.ts');
    expect(m.estado.retrato(P.id)).toBe(segundo);
    // Projeto desconhecido: o retrato vazio, sempre o mesmo.
    expect(m.estado.retrato('x')).toBe(m.estado.retrato('y'));
  });

  it('guardarRolagem não avisa nem troca o retrato; o valor aparece na próxima mudança e ao sair', async () => {
    const m = montar();
    await entrarCom(m, lista(['a.ts']));
    const ouvinte = vi.fn();
    const cancelar = m.estado.assinar(ouvinte);
    const antes = m.estado.retrato(P.id);
    m.estado.guardarRolagem(P.id, 48);
    m.estado.guardarRolagem(P.id, 72);
    expect(ouvinte).not.toHaveBeenCalled();
    expect(m.estado.retrato(P.id)).toBe(antes);
    expect(antes.rolagem).toBe(0);
    m.estado.selecionar(P.id, 'a.ts');
    expect(m.estado.retrato(P.id).rolagem).toBe(72);
    m.estado.guardarRolagem(P.id, 96);
    m.estado.sair();
    expect(m.estado.retrato(P.id).rolagem).toBe(96);
    cancelar();
    m.estado.selecionar(P.id, null);
    expect(ouvinte).toHaveBeenCalledTimes(2);
  });
});
