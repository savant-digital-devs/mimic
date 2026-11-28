import { win32 } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { AVISO_DO_MANIFESTO_INVALIDO } from '../../compartilhado/textos';
import {
  criarProcuraDoPrincipal,
  enderecoDoOrigin,
  procurarNaPasta,
  procurarRepositorios,
  repositorioDoOrigin,
  type LeituraDoManifesto,
  type OpcoesDaProcura,
  type SistemaDeArquivosDaProcura,
  type TipoDeEntrada,
} from './procura';
import { ResultadosDeProcura, type SituacaoDaPasta } from './resultados-de-procura';

// R-17.8 com um `fs` falso (milhares de pastas sem tocar o disco): dev/analise, worktree, manifesto do Kaiser, teto, prazo,
// junções e cancelamento. A versão com o disco real e junções de verdade está em testes/integracao/workspaces/procura-real.

const RAIZ = 'C:\\k';

/**
 * Um `fs` falso a partir de caminhos relativos à raiz: `x/` é pasta, `x` é arquivo, `x@` é ponto de reanálise (junção). As
 * pastas intermediárias existem sozinhas. `semAcesso` rejeita a listagem e o `.git` daquelas pastas.
 */
function fsFalso(caminhos: string[], semAcesso: string[] = []) {
  const filhos = new Map<string, Map<string, TipoDeEntrada>>();
  const garantir = (pasta: string) => filhos.get(pasta) ?? (filhos.set(pasta, new Map()), filhos.get(pasta)!);
  garantir(RAIZ.toLowerCase());
  for (const bruto of caminhos) {
    const tipo: TipoDeEntrada = bruto.endsWith('/') ? 'pasta' : bruto.endsWith('@') ? 'link' : 'arquivo';
    const partes = bruto.replace(/[/@]$/, '').split('/');
    let atual = RAIZ;
    partes.forEach((parte, i) => {
      const ultimo = i === partes.length - 1;
      garantir(atual.toLowerCase()).set(parte, ultimo ? tipo : 'pasta');
      atual = win32.join(atual, parte);
      if (!ultimo || tipo === 'pasta') garantir(atual.toLowerCase());
    });
  }
  const bloqueadas = new Set(semAcesso.map((r) => win32.join(RAIZ, r).toLowerCase()));
  const listadas: string[] = [];
  /** Cada caminho que o `fs` recebeu, em qualquer método. */
  const tocados: string[] = [];
  const fs: SistemaDeArquivosDaProcura = {
    tipo: async (caminho) => {
      tocados.push(caminho);
      if (filhos.has(caminho.toLowerCase())) return 'pasta';
      return filhos.get(win32.dirname(caminho).toLowerCase())?.get(win32.basename(caminho)) ?? 'ausente';
    },
    listar: async (pasta) => {
      listadas.push(pasta);
      tocados.push(pasta);
      if (bloqueadas.has(pasta.toLowerCase())) throw Object.assign(new Error('sem acesso'), { code: 'EPERM' });
      const mapa = filhos.get(pasta.toLowerCase());
      if (!mapa) throw Object.assign(new Error('não existe'), { code: 'ENOENT' });
      return [...mapa].map(([nome, tipo]) => ({ nome, tipo }));
    },
    git: async (pasta) => {
      tocados.push(pasta);
      if (bloqueadas.has(pasta.toLowerCase())) throw Object.assign(new Error('sem acesso'), { code: 'EPERM' });
      const tipo = filhos.get(pasta.toLowerCase())?.get('.git');
      return tipo === undefined ? 'ausente' : tipo === 'pasta' ? 'pasta' : 'outro';
    },
  };
  return { fs, listadas, tocados };
}

const opcoes = (partes: Partial<OpcoesDaProcura> = {}): OpcoesDaProcura => ({ teto: 2_000, prazoMs: 3_000, sinal: new AbortController().signal, aoAvancar: () => undefined, ...partes });

/** A pasta de um Kaiser: `analise/` e `dev/` com 10 repositórios, worktrees em `dev/.worktrees/` e um solto na raiz. */
const KAISER = [
  ...Array.from({ length: 10 }, (_, i) => `dev/repo${i}/.git/`),
  ...Array.from({ length: 3 }, (_, i) => `analise/repo${i}/.git/`),
  'dev/.worktrees/repo0/86abc/.git',
  'dev/node_modules/pacote/.git/',
  'outra/aninhado/.git/',
  'Solto/.git/',
];
const DE_DEV = Array.from({ length: 10 }, (_, i) => win32.join(RAIZ, 'dev', `repo${i}`));

/** Manifesto no formato real do Kaiser: `dev` absoluto, com barras normais, dentro da raiz. */
const manifesto = (devs: unknown[]): string => JSON.stringify({ raiz: 'C:/k', projetos: devs.map((dev, i) => ({ nome: `p${i}`, dev })) });

/** Nenhum caminho fora da raiz, UNC ou com `..` chegou ao `fs` (nenhuma conexão de rede sai, CA-17.2). */
const soDentroDaRaiz = (tocados: string[]) => {
  for (const caminho of tocados) {
    expect(caminho.toLowerCase().startsWith(`${RAIZ.toLowerCase()}`), caminho).toBe(true);
    expect(caminho, caminho).not.toMatch(/^[\\/]{2}/);
    expect(caminho.split('\\'), caminho).not.toContain('..');
  }
};

describe('procura de repositórios (R-17.8)', () => {
  it('CA-17.1: dev e analise → só os 10 de dev e a contagem; worktree não conta; sem manifesto, os mesmos', async () => {
    const { fs } = fsFalso(KAISER);
    const sem = await procurarRepositorios(RAIZ, fs, opcoes());
    // Os 10 de dev/ e o solto na raiz; outra/aninhado fica de fora (só dev/ desce); os 3 de analise/ são contados.
    expect(sem).toEqual({ repositorios: [...DE_DEV, win32.join(RAIZ, 'Solto')].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase())), foraDeAnalise: 3, pulados: 0, parouNoTeto: false });

    // Com o manifesto do Kaiser (os 10 de dev): exatamente os mesmos 10, e a contagem de analise/ continua.
    const texto = manifesto(DE_DEV.map((p) => p.replaceAll('\\', '/')));
    const com = await procurarNaPasta(RAIZ, opcoes(), { fs, lerManifesto: async () => ({ tipo: 'ok', texto }) });
    expect(com).toEqual({ repositorios: DE_DEV, foraDeAnalise: 3, pulados: 0, parouNoTeto: false, manifestoInvalido: false });
    const ausente = await procurarNaPasta(RAIZ, opcoes(), { fs, lerManifesto: async () => ({ tipo: 'ausente' }) });
    expect(ausente.repositorios.filter((p) => p.includes('\\dev\\'))).toEqual(DE_DEV);

    // Sem analise/, todos até a profundidade 2 entram (e a 3 não).
    const livre = fsFalso(['a/.git/', 'b/c/.git/', 'b/c/d/e/.git/', '.oculta/x/.git/']);
    expect((await procurarRepositorios(RAIZ, livre.fs, opcoes())).repositorios).toEqual([win32.join(RAIZ, 'a'), win32.join(RAIZ, 'b', 'c')]);
  });

  it('CA-17.2: entradas hostis não entram e são contadas; manifesto quebrado → vale a procura; resolverReal nunca recebe UNC nem absoluto', async () => {
    // `fora` é uma junção (para fora da raiz): nunca é seguida.
    const { fs, tocados } = fsFalso([...KAISER, 'dev/sem-git/', 'fora@']);
    const texto = manifesto(['..\\..\\Windows', 'C:\\', '\\\\host\\x', '//host/x', 'dev/nao-existe', 'dev/repo1', 'dev\\repo1', 'dev/sem-git', 'fora', 'C:/outra/dev/repo2', 'D:dev', 'dev/repo2:fluxo', 42, null]);
    const r = await procurarNaPasta(RAIZ, opcoes(), { fs, lerManifesto: async () => ({ tipo: 'ok', texto }) });
    expect(r.repositorios).toEqual([win32.join(RAIZ, 'dev', 'repo1')]);
    // 14 entradas, 1 aceita: as outras 13 puladas e contadas.
    expect(r.pulados).toBe(13);
    expect(r.manifestoInvalido).toBe(false);
    // Nada fora da raiz, UNC ou com `..` chega ao `fs` (nenhuma conexão de rede); nada abaixo da junção.
    soDentroDaRaiz(tocados);
    expect(tocados.filter((c) => c.toLowerCase().startsWith(`${RAIZ.toLowerCase()}\\fora\\`))).toEqual([]);

    // Manifesto quebrado (JSON inválido, ou sem a lista): ignorado, vale a procura.
    for (const quebrado of ['{ "projetos": [', '[]', '{"projetos": {}}', '']) {
      const q = await procurarNaPasta(RAIZ, opcoes(), { fs, lerManifesto: async () => ({ tipo: 'ok', texto: quebrado }) });
      expect(q.manifestoInvalido, quebrado).toBe(true);
      expect(q.repositorios.filter((p) => p.includes('\\dev\\'))).toEqual(DE_DEV);
    }
  });

  it('CA-17.32: 300 KiB ou 250 entradas → ignorado com aviso', async () => {
    const { fs } = fsFalso(KAISER);
    const grande = manifesto([DE_DEV[0]!.replaceAll('\\', '/')]).replace('"raiz"', `"x": "${'a'.repeat(300 * 1024)}", "raiz"`);
    const muitas = manifesto(Array.from({ length: 250 }, (_, i) => `dev/repo${i % 10}`));
    const duzentas = manifesto(Array.from({ length: 200 }, (_, i) => `dev/repo${i % 10}`));
    const avisos: unknown[] = [];
    const procurar = (leitura: LeituraDoManifesto) =>
      criarProcuraDoPrincipal({
        fs,
        lerManifesto: async () => leitura,
        caminhoReal: async (c) => c,
        repositorioDe: async () => null,
        resultados: new ResultadosDeProcura(() => 'r1'),
        situacoes: (reais) => reais.map(() => ({ tipo: 'livre' })),
        workspaces: () => [],
        avisar: (aviso) => avisos.push(aviso),
      }).procurar(RAIZ, { sinal: new AbortController().signal, aoAvancar: () => undefined });
    for (const leitura of [{ tipo: 'ok', texto: grande }, { tipo: 'ok', texto: muitas }, { tipo: 'invalido' }] as LeituraDoManifesto[]) {
      avisos.length = 0;
      const r = await procurar(leitura);
      // Vale a procura (os 10 de dev e o solto), com o aviso.
      expect(r.ok && r.valor.itens.map((i) => i.nome)).toEqual([...DE_DEV.map((p) => win32.basename(p)), 'Solto']);
      expect(avisos).toEqual([{ nivel: 'aviso', texto: AVISO_DO_MANIFESTO_INVALIDO }]);
    }
    // 200 entradas é o limite: vale o manifesto (repetidas puladas e contadas), sem aviso.
    avisos.length = 0;
    const r = await procurar({ tipo: 'ok', texto: duzentas });
    expect(r.ok && r.valor).toMatchObject({ pulados: 190, itens: DE_DEV.map((p) => ({ nome: win32.basename(p) })) });
    expect(avisos).toEqual([]);
  });

  it('CA-17.3 @tempo: fs falso com 3.000 pastas para no teto; junções não seguidas; sinal cancela', async () => {
    const muitas = ['ciclo@', 'para-fora@', ...Array.from({ length: 3_000 }, (_, i) => `p${String(i).padStart(4, '0')}/`)];
    const { fs, listadas } = fsFalso(muitas);
    const andamento: number[] = [];
    const r = await procurarRepositorios(RAIZ, fs, opcoes({ aoAvancar: (n) => andamento.push(n) }));
    expect(r.parouNoTeto).toBe(true);
    expect(andamento.at(-1)).toBe(2_000);
    // A raiz e 2.000 pastas listadas; nenhuma junção.
    expect(listadas).toHaveLength(2_001);
    expect(listadas.filter((p) => /ciclo|para-fora/.test(p))).toEqual([]);

    // O prazo também é teto: um `fs` lento para em `prazoMs` com o que achou.
    const lento: SistemaDeArquivosDaProcura = { ...fs, listar: async (p) => (p === RAIZ ? fs.listar(p) : new Promise((ok) => setTimeout(() => ok([]), 20))) };
    const inicio = Date.now();
    const parou = await procurarRepositorios(RAIZ, lento, opcoes({ prazoMs: 100 }));
    expect(parou.parouNoTeto).toBe(true);
    expect(Date.now() - inicio).toBeLessThan(1_000);

    // Cancelar: antes de começar e no meio, a procura rejeita e para de olhar pastas.
    const antes = new AbortController();
    antes.abort();
    await expect(procurarRepositorios(RAIZ, fs, opcoes({ sinal: antes.signal }))).rejects.toThrow();
    const meio = new AbortController();
    let vistas = 0;
    const procura = procurarRepositorios(RAIZ, fs, opcoes({ sinal: meio.signal, aoAvancar: (n) => ((vistas = n), n === 50 && meio.abort()) }));
    await expect(procura).rejects.toThrow();
    expect(vistas).toBe(50);
  });

  it('pasta sem permissão durante a procura é pulada e contada', async () => {
    const { fs } = fsFalso(['a/.git/', 'b/c/.git/', 'trancada/x/.git/', 'b/fechada/'], ['trancada', 'b\\fechada']);
    expect(await procurarRepositorios(RAIZ, fs, opcoes())).toEqual({ repositorios: [win32.join(RAIZ, 'a'), win32.join(RAIZ, 'b', 'c')], foraDeAnalise: 0, pulados: 2, parouNoTeto: false });
  });

  it('CA-17.3 @tempo: leitura que não termina não segura a procura: o prazo e o Cancelar resolvem logo, com o que achou', async () => {
    const { fs } = fsFalso(['a/.git/', 'lenta/', 'z/.git/', 'grupo/lenta2/', 'grupo/b/.git/']);
    // `lenta` (pasta numa unidade fora do ar, ou com 500 mil itens) nunca responde; `grupo\lenta2` também não, no `.git`.
    const nunca = new Promise<never>(() => undefined);
    const preso: SistemaDeArquivosDaProcura = {
      ...fs,
      listar: (p) => (p.endsWith('\\lenta') ? nunca : fs.listar(p)),
      git: (p) => (p.endsWith('\\lenta2') ? nunca : fs.git(p)),
    };
    const inicio = Date.now();
    const r = await procurarRepositorios(RAIZ, preso, opcoes({ prazoMs: 200 }));
    expect(Date.now() - inicio).toBeLessThan(1_000);
    expect(r).toEqual({ repositorios: [win32.join(RAIZ, 'a'), win32.join(RAIZ, 'grupo', 'b'), win32.join(RAIZ, 'z')], foraDeAnalise: 0, pulados: 0, parouNoTeto: true });

    // Cancelar com a leitura presa: rejeita em seguida, sem esperar a leitura nem o prazo.
    const controle = new AbortController();
    const procura = procurarRepositorios(RAIZ, preso, opcoes({ sinal: controle.signal, prazoMs: 60_000 }));
    setTimeout(() => controle.abort(), 50);
    const cancelou = Date.now();
    await expect(procura).rejects.toThrow();
    expect(Date.now() - cancelou).toBeLessThan(1_000);

    // O manifesto também: entrada cuja pasta não responde não segura a procura.
    const manifestoPreso: SistemaDeArquivosDaProcura = { ...fs, tipo: (c) => (c.endsWith('\\lenta') ? nunca : fs.tipo(c)) };
    const comManifesto = Date.now();
    const m = await procurarNaPasta(RAIZ, opcoes({ prazoMs: 200 }), { fs: manifestoPreso, lerManifesto: async () => ({ tipo: 'ok', texto: manifesto(['lenta', 'a']) }) });
    expect(Date.now() - comManifesto).toBeLessThan(1_000);
    expect(m).toMatchObject({ repositorios: [win32.join(RAIZ, 'a')], pulados: 1, parouNoTeto: true });
  });

  it('CA-17.3: a fila da profundidade 2 não passa do teto', async () => {
    const { fs } = fsFalso(Array.from({ length: 5_000 }, (_, i) => `grande/f${i}/`));
    let gits = 0;
    const r = await procurarRepositorios(RAIZ, { ...fs, git: (p) => ((gits += 1), fs.git(p)) }, opcoes({ teto: 100 }));
    expect(r.parouNoTeto).toBe(true);
    expect(gits).toBe(99);
  });

  it('CA-17.2: junção do manifesto para um caminho de rede (\\\\host\\share) não é seguida nem resolvida', async () => {
    // `dev\rede` e `atalho` são pontos de reanálise (o alvo seria `\\host\share`): o `fs` só os vê com `tipo` (lstat, que não
    // segue), e nada abaixo deles é tocado.
    const { fs, tocados } = fsFalso(['dev/repo1/.git/', 'dev/rede@', 'atalho@']);
    const r = await procurarNaPasta(RAIZ, opcoes(), { fs, lerManifesto: async () => ({ tipo: 'ok', texto: manifesto(['dev/rede', 'dev/rede/sub', 'atalho/repo', 'dev/repo1']) }) });
    expect(r).toMatchObject({ repositorios: [win32.join(RAIZ, 'dev', 'repo1')], pulados: 3, manifestoInvalido: false });
    soDentroDaRaiz(tocados);
    expect(tocados.filter((c) => /\\rede\\|\\atalho\\/i.test(c))).toEqual([]);
  });

  it('donoDoRemoto do item com SSH e caixa diferente', () => {
    // Review Focus: SSH e HTTPS com outra caixa dão o mesmo dono (minúsculo, de `donoDoRemoto`).
    expect(repositorioDoOrigin('git@github.com:Dono/Repo.git')).toBe('dono/Repo');
    expect(repositorioDoOrigin('https://github.com/DONO/Repo')).toBe('dono/Repo');
    expect(repositorioDoOrigin('ssh://git@github.com/dono/Repo.git')).toBe('dono/Repo');
    expect(repositorioDoOrigin('C:\\pasta\\repo')).toBeNull();
    const config = ['[core]', '\turl = errada', '[remote "upstream"]', '\turl = https://github.com/outro/x.git', '[remote "origin"]', '\tfetch = +refs/heads/*:refs/remotes/origin/*', '\turl = git@github.com:Dono/Repo.git'].join('\r\n');
    expect(enderecoDoOrigin(config)).toBe('git@github.com:Dono/Repo.git');
    expect(enderecoDoOrigin('[remote "upstream"]\n\turl = x')).toBeNull();
  });

  it('o resultado guardado tem as pastas na ordem dos itens, sem as recusadas, e é de uso único', async () => {
    const { fs } = fsFalso(['a/.git/', 'b/.git/', 'c/.git/', 'd/.git/']);
    const resultados = new ResultadosDeProcura(() => 'r1');
    const situacao = { [win32.join(RAIZ, 'a')]: { tipo: 'livre' }, [win32.join(RAIZ, 'b')]: { tipo: 'aberta', workspaceId: 'geral' }, [win32.join(RAIZ, 'c')]: { tipo: 'recusa' }, [win32.join(RAIZ, 'd')]: { tipo: 'aberta', workspaceId: 'w2' } } as const;
    const repositorioDe = vi.fn(async (p: string) => (p.endsWith('a') ? 'dono/a' : null));
    const r = await criarProcuraDoPrincipal({
      fs,
      lerManifesto: async () => ({ tipo: 'ausente' }),
      caminhoReal: async (c) => c,
      repositorioDe,
      resultados,
      situacoes: (reais) => reais.map((p) => situacao[p as keyof typeof situacao] as SituacaoDaPasta),
      workspaces: () => [{ id: 'w2', nome: 'Loja', pastaRaiz: 'C:\\loja' }, { id: 'geral', nome: 'Geral', pastaRaiz: null }],
      avisar: () => undefined,
    }).procurar('C:\\k', { sinal: new AbortController().signal, aoAvancar: () => undefined });
    expect(r).toEqual({
      ok: true,
      valor: {
        resultadoId: 'r1',
        // O nome da pasta escolhida: o padrão do nome do workspace (R-17.9).
        nome: 'k',
        itens: [
          { nome: 'a', repositorio: 'dono/a', situacao: 'livre' },
          { nome: 'b', repositorio: null, situacao: 'em-geral', workspace: { nome: 'Geral', pastaRaiz: null } },
          { nome: 'd', repositorio: null, situacao: 'em-outro', workspace: { nome: 'Loja', pastaRaiz: 'C:\\loja' } },
        ],
        foraDeAnalise: 0,
        pulados: 1,
        parouNoTeto: false,
      },
    });
    expect(resultados.tomar('r1')).toEqual({ raiz: 'C:\\k', pastas: ['a', 'b', 'd'].map((n) => win32.join(RAIZ, n)) });
    expect(resultados.tomar('r1')).toBeNull();
  });
});

describe('revisão final (Task 7: N2, N4, Minor 9)', () => {
  const nunca = new Promise<never>(() => undefined);

  it('N2: parada pelo prazo dá parouNoTeto mesmo com o relógio disparando antes da hora (Date.now ainda antes do fim)', async () => {
    const { fs } = fsFalso(['a/.git/', 'lenta/']);
    const preso: SistemaDeArquivosDaProcura = { ...fs, listar: (p) => (p.endsWith('\\lenta') ? nunca : fs.listar(p)) };
    // O temporizador do prazo dispara, mas para o `Date.now` o fim ainda não chegou (o ~1 ms adiantado do Windows, exagerado).
    const agora = Date.now();
    const relogio = vi.spyOn(Date, 'now').mockReturnValue(agora);
    try {
      const r = await procurarRepositorios(RAIZ, preso, opcoes({ prazoMs: 30 }));
      expect(r).toEqual({ repositorios: [win32.join(RAIZ, 'a')], foraDeAnalise: 0, pulados: 0, parouNoTeto: true });
    } finally {
      relogio.mockRestore();
    }
  });

  it('N4: com manifesto válido, a parada da procura ("A procura parou") continua valendo', async () => {
    const { fs } = fsFalso(Array.from({ length: 50 }, (_, i) => `p${i}/`).concat(['dev/r/.git/']));
    const r = await procurarNaPasta(RAIZ, opcoes({ teto: 10 }), { fs, lerManifesto: async () => ({ tipo: 'ok', texto: manifesto(['dev/r']) }) });
    expect(r).toMatchObject({ repositorios: [win32.join(RAIZ, 'dev', 'r')], parouNoTeto: true, manifestoInvalido: false });
  });

  it('Minor 9: a leitura do .git/config presa não segura a procura: o prazo dá o item sem dono, e o Cancelar rejeita logo', async () => {
    const { fs } = fsFalso(['a/.git/', 'b/.git/']);
    const deps = (repositorioDe: (p: string) => Promise<string | null>) =>
      criarProcuraDoPrincipal({
        fs,
        lerManifesto: async () => ({ tipo: 'ausente' }),
        caminhoReal: async (c) => c,
        repositorioDe,
        resultados: new ResultadosDeProcura(() => 'r1'),
        situacoes: (reais) => reais.map(() => ({ tipo: 'livre' })),
        workspaces: () => [],
        avisar: () => undefined,
        prazoMs: 200,
      });
    const inicio = Date.now();
    const r = await deps(async (p) => (p.endsWith('\\a') ? nunca : 'dono/b')).procurar(RAIZ, { sinal: new AbortController().signal, aoAvancar: () => undefined });
    expect(Date.now() - inicio).toBeLessThan(1_000);
    expect(r.ok && r.valor.itens.map((i) => [i.nome, i.repositorio])).toEqual([
      ['a', null],
      ['b', 'dono/b'],
    ]);

    const controle = new AbortController();
    const procura = deps(() => nunca).procurar(RAIZ, { sinal: controle.signal, aoAvancar: () => undefined });
    setTimeout(() => controle.abort(), 20);
    const cancelou = Date.now();
    await expect(procura).rejects.toThrow();
    expect(Date.now() - cancelou).toBeLessThan(150);
  });
});
