// Leitura de pasta da árvore em disco real (plano 04, tarefa 2; D-147, D-154, emenda 1): links resolvidos com teto, `.git` e o
// temporário do Mimic escondidos sem gastar vaga, e a ordem natural da árvore. As junções são de verdade (não exigem elevação);
// o que a máquina não deixa criar sem privilégio (link simbólico de arquivo, link para caminho UNC) é simulado pela borda do
// `fs` (o `readdir` e o `readlink` que a listagem usa), dito no título de cada caso.
import { mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import type { Dirent } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { LIMITE_DE_LINKS_RESOLVIDOS } from '../../../src/compartilhado/arvore/contrato';
import { listarNoProjeto, type EntradaDeListagem } from '../../../src/principal/arquivos/operacoes';
import { montarListagem } from '../../../src/principal/arvore/listagem';
import { criarJuncao } from '../../apoio/disco-windows';
import { pastaTemporaria } from '../../apoio/temporaria';

/** Espiões que repassam ao `fs` real; um caso pode trocar o que um nome devolve (simulação) por `simular`. */
const espiao = vi.hoisted(() => ({
  readdir: vi.fn(),
  readlink: vi.fn(),
  stat: vi.fn(),
  /** Nomes que o `readdir` devolve como link e o alvo que o `readlink` dá a cada um (caminho absoluto do link → alvo). */
  links: new Map<string, string>(),
}));
vi.mock('node:fs/promises', async (original) => {
  const real = await original<typeof import('node:fs/promises')>();
  espiao.readdir.mockImplementation(async (pasta: string, opcoes?: unknown) => {
    const entradas = (await (real.readdir as (p: string, o?: unknown) => Promise<unknown[]>)(pasta, opcoes)) as Dirent[];
    if (espiao.links.size === 0) return entradas;
    return entradas.map((d) => {
      if (!espiao.links.has(join(pasta, d.name).toLowerCase())) return d;
      const comoLink = Object.assign(Object.create(Object.getPrototypeOf(d) as object) as Dirent, d);
      return Object.assign(comoLink, { isSymbolicLink: () => true, isFile: () => false, isDirectory: () => false });
    });
  });
  espiao.readlink.mockImplementation(async (caminho: string) => {
    const simulado = espiao.links.get(String(caminho).toLowerCase());
    return simulado ?? (real.readlink as (p: string) => Promise<string>)(caminho);
  });
  espiao.stat.mockImplementation(real.stat);
  return { ...real, readdir: espiao.readdir, readlink: espiao.readlink, stat: espiao.stat };
});

const area = pastaTemporaria('mimic-listar-links-');
afterAll(() => rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }));

let contador = 0;
/** Um projeto e uma pasta de fora novos, irmãos, para cada caso. */
function novoCenario(): { raiz: string; fora: string } {
  const base = join(area, String(contador++));
  const raiz = join(base, 'projeto');
  const fora = join(base, 'fora');
  mkdirSync(raiz, { recursive: true });
  mkdirSync(fora, { recursive: true });
  writeFileSync(join(fora, 'segredo-de-fora.txt'), 'segredo');
  return { raiz, fora };
}

async function listar(raiz: string, relativo = ''): Promise<EntradaDeListagem[]> {
  const r = await listarNoProjeto(raiz, relativo);
  if (!r.ok) throw new Error(`a listagem falhou: ${r.erro.codigo}`);
  return r.valor;
}

const porNome = (entradas: readonly EntradaDeListagem[]) => Object.fromEntries(entradas.map((e) => [e.nome, { tipo: e.tipo, link: e.link }]));
/** Caminhos (em minúsculas) que o espião recebeu. */
const tocados = (fn: typeof espiao.stat): string[] => fn.mock.calls.map((c) => String(c[0]).toLowerCase());

beforeEach(() => {
  espiao.links.clear();
  espiao.readdir.mockClear();
  espiao.readlink.mockClear();
  espiao.stat.mockClear();
});

describe('CA-02.1: listagem com links', () => {
  it('junção para dentro vira pasta dentro, junção para fora vira pasta fora e listar a própria junção dá FORA_DO_PROJETO, alvo apagado vira outro quebrado', async () => {
    const { raiz, fora } = novoCenario();
    mkdirSync(join(raiz, 'src'));
    writeFileSync(join(raiz, 'src', 'a.ts'), '');
    criarJuncao(join(raiz, 'atalho-dentro'), join(raiz, 'src'));
    criarJuncao(join(raiz, 'atalho-fora'), fora);
    const apagado = join(raiz, 'alvo-que-some');
    mkdirSync(apagado);
    criarJuncao(join(raiz, 'atalho-quebrado'), apagado);
    rmSync(apagado, { recursive: true });

    const entradas = await listar(raiz);
    expect(porNome(entradas)).toEqual({
      src: { tipo: 'pasta', link: 'nao' },
      'atalho-dentro': { tipo: 'pasta', link: 'dentro' },
      'atalho-fora': { tipo: 'pasta', link: 'fora' },
      'atalho-quebrado': { tipo: 'outro', link: 'quebrado' },
    });
    // O conteúdo de fora nunca é lido: nem `readdir` nem `stat` do alvo de fora (o `realpath` só diz onde ele está).
    expect(tocados(espiao.readdir).some((c) => c.startsWith(fora.toLowerCase()))).toBe(false);
    expect(tocados(espiao.stat).some((c) => c.startsWith(fora.toLowerCase()))).toBe(false);
    expect(JSON.stringify(entradas)).not.toContain('segredo-de-fora');

    // Abrir a própria junção para fora é recusado, sem listar o que há do outro lado.
    espiao.readdir.mockClear();
    expect(await listarNoProjeto(raiz, 'atalho-fora')).toMatchObject({ ok: false, erro: { codigo: 'FORA_DO_PROJETO' } });
    expect(await listarNoProjeto(raiz, 'atalho-fora\\segredo-de-fora.txt')).toMatchObject({ ok: false, erro: { codigo: 'FORA_DO_PROJETO' } });
    expect(tocados(espiao.readdir).some((c) => c.startsWith(fora.toLowerCase()))).toBe(false);
    // A junção para dentro abre e lista o alvo, que é do projeto.
    expect(porNome(await listar(raiz, 'atalho-dentro'))).toEqual({ 'a.ts': { tipo: 'arquivo', link: 'nao' } });
  });

  it('link de arquivo vira arquivo dentro (link simbólico simulado no readdir e no readlink: criar um exige privilégio que a máquina não dá)', async () => {
    const { raiz } = novoCenario();
    writeFileSync(join(raiz, 'alvo.txt'), 'x');
    // O "link" é um arquivo de verdade dentro do projeto: o `realpath` dele cai dentro e o `stat` diz arquivo.
    writeFileSync(join(raiz, 'link-de-arquivo.txt'), 'x');
    espiao.links.set(join(raiz, 'link-de-arquivo.txt').toLowerCase(), join(raiz, 'alvo.txt'));
    expect(porNome(await listar(raiz))).toEqual({
      'alvo.txt': { tipo: 'arquivo', link: 'nao' },
      'link-de-arquivo.txt': { tipo: 'arquivo', link: 'dentro' },
    });
    expect(espiao.readlink).toHaveBeenCalledTimes(1);
  });

  it('300 junções dão 256 conferidas e 44 nao-conferido, e .git como arquivo (worktree) não aparece', async () => {
    const { raiz, fora } = novoCenario();
    mkdirSync(join(raiz, 'alvo'));
    for (let i = 0; i < 300; i++) criarJuncao(join(raiz, `j${String(i).padStart(3, '0')}`), i % 2 === 0 ? join(raiz, 'alvo') : fora);
    writeFileSync(join(raiz, '.git'), 'gitdir: C:/outro/.git/worktrees/x\n');

    const entradas = await listar(raiz);
    const links = entradas.filter((e) => e.nome.startsWith('j'));
    expect(links).toHaveLength(300);
    const conferidas = links.filter((e) => e.link === 'dentro' || e.link === 'fora');
    const naoConferidas = links.filter((e) => e.link === 'nao-conferido');
    expect(conferidas).toHaveLength(LIMITE_DE_LINKS_RESOLVIDOS);
    expect(naoConferidas).toHaveLength(300 - LIMITE_DE_LINKS_RESOLVIDOS);
    // O que passou do teto vai como pasta com marca de link (D-147), para ser conferido quando aberto.
    expect(naoConferidas.every((e) => e.tipo === 'pasta')).toBe(true);
    // As conferidas são as primeiras na ordem do disco, cada uma com o lado certo.
    for (const e of conferidas) expect(e.link).toBe(Number(e.nome.slice(1)) % 2 === 0 ? 'dentro' : 'fora');
    // Nenhum link além do teto foi resolvido.
    expect(espiao.readlink).toHaveBeenCalledTimes(LIMITE_DE_LINKS_RESOLVIDOS);

    const listagem = montarListagem(entradas);
    expect(listagem.nomes).not.toContain('.git');
    expect(listagem.total).toBe(301);
    expect(listagem.nomes).toHaveLength(301);
  });
});

describe('listagem em disco real: escondidos, UNC e ordem', () => {
  it('.git e o temporário do Mimic, como pasta, arquivo ou junção, não aparecem nem gastam vaga de link', async () => {
    const { raiz } = novoCenario();
    mkdirSync(join(raiz, 'alvo'));
    for (let i = 0; i < LIMITE_DE_LINKS_RESOLVIDOS; i++) criarJuncao(join(raiz, `j${String(i).padStart(3, '0')}`), join(raiz, 'alvo'));
    // Escondidos que são links vêm antes na ordem do disco (ponto e til antes de "j"): se gastassem vaga, o último visível sobraria.
    criarJuncao(join(raiz, '.git'), join(raiz, 'alvo'));
    criarJuncao(join(raiz, '.~mimic-0123456789abcdef.tmp'), join(raiz, 'alvo'));
    mkdirSync(join(raiz, 'sub', '.GIT'), { recursive: true });
    writeFileSync(join(raiz, 'sub', '.~mimic-fedcba9876543210.tmp'), '');
    // Parecidos que aparecem.
    writeFileSync(join(raiz, '.gitignore'), '');
    mkdirSync(join(raiz, '.github'));
    writeFileSync(join(raiz, '.~mimic-123.tmp'), '');

    const entradas = await listar(raiz);
    const visiveis = entradas.filter((e) => e.nome.startsWith('j'));
    expect(visiveis.filter((e) => e.link === 'dentro')).toHaveLength(LIMITE_DE_LINKS_RESOLVIDOS);
    expect(entradas.filter((e) => e.link === 'nao-conferido').map((e) => e.nome).sort()).toEqual(['.git', '.~mimic-0123456789abcdef.tmp']);
    expect(espiao.readlink).toHaveBeenCalledTimes(LIMITE_DE_LINKS_RESOLVIDOS);

    const raizMontada = montarListagem(entradas);
    expect(raizMontada.nomes).not.toContain('.git');
    expect(raizMontada.nomes).not.toContain('.~mimic-0123456789abcdef.tmp');
    expect(raizMontada.nomes).toEqual(expect.arrayContaining(['.gitignore', '.github', '.~mimic-123.tmp']));
    expect(raizMontada.total).toBe(LIMITE_DE_LINKS_RESOLVIDOS + 5);
    expect(montarListagem(await listar(raiz, 'sub'))).toEqual({ total: 0, nomes: [], tipos: [], links: [] });
  });

  it('@tempo link para \\\\192.0.2.1\\x vira fora sem conexão e em até 300 ms (alvo UNC simulado no readlink: o Windows não cria o link sem privilégio)', async () => {
    const { raiz } = novoCenario();
    mkdirSync(join(raiz, 'alvo-local'));
    // A junção aponta, de verdade, para dentro do projeto: se a listagem seguisse o link em vez de parar no alvo UNC gravado,
    // o resultado seria `dentro`. O `readlink` devolve o que um link simbólico para a rede gravaria.
    for (const [nome, alvo] of [
      ['rede', '\\\\192.0.2.1\\x'],
      ['rede-barra', '//192.0.2.1/x'],
      ['rede-longo', '\\\\?\\UNC\\192.0.2.1\\x'],
      ['dispositivo', '\\??\\UNC\\192.0.2.1\\x'],
    ] as const) {
      criarJuncao(join(raiz, nome), join(raiz, 'alvo-local'));
      espiao.links.set(join(raiz, nome).toLowerCase(), alvo);
    }
    const inicio = performance.now();
    const entradas = await listar(raiz);
    const ms = performance.now() - inicio;
    expect(porNome(entradas)).toEqual({
      'alvo-local': { tipo: 'pasta', link: 'nao' },
      rede: { tipo: 'pasta', link: 'fora' },
      'rede-barra': { tipo: 'pasta', link: 'fora' },
      'rede-longo': { tipo: 'pasta', link: 'fora' },
      dispositivo: { tipo: 'pasta', link: 'fora' },
    });
    expect(tocados(espiao.stat).some((c) => c.includes('192.0.2.1'))).toBe(false);
    expect(ms).toBeLessThan(300);
  });

  it('@tempo junção que o Node grava com alvo \\\\192.0.2.1\\x (o Windows não a resolve) vira outro quebrado, sem conexão e em até 300 ms', async () => {
    const { raiz } = novoCenario();
    // O Node aceita criar a junção, mas o ponto de montagem não pode apontar para a rede: o `readlink` falha e o link é quebrado.
    symlinkSync('\\\\192.0.2.1\\x', join(raiz, 'juncao-de-rede'), 'junction');
    const inicio = performance.now();
    const entradas = await listar(raiz);
    const ms = performance.now() - inicio;
    expect(porNome(entradas)).toEqual({ 'juncao-de-rede': { tipo: 'outro', link: 'quebrado' } });
    expect(tocados(espiao.stat).some((c) => c.includes('192.0.2.1'))).toBe(false);
    expect(ms).toBeLessThan(300);
  });

  it('a ordem natural vem do disco: pastas antes, números por valor, acento e caixa ignorados', async () => {
    const { raiz } = novoCenario();
    for (const nome of ['arquivo10.txt', 'arquivo2.txt', 'Zebra', 'éter', 'abelha', 'Ábaco', 'aa.txt']) writeFileSync(join(raiz, nome), '');
    for (const nome of ['zz', 'pasta10', 'pasta9']) mkdirSync(join(raiz, nome));
    criarJuncao(join(raiz, 'link-de-pasta'), join(raiz, 'zz'));
    const listagem = montarListagem(await listar(raiz));
    expect(listagem.nomes).toEqual(['link-de-pasta', 'pasta9', 'pasta10', 'zz', 'aa.txt', 'Ábaco', 'abelha', 'arquivo2.txt', 'arquivo10.txt', 'éter', 'Zebra']);
    expect(listagem.tipos).toEqual(['pasta', 'pasta', 'pasta', 'pasta', 'arquivo', 'arquivo', 'arquivo', 'arquivo', 'arquivo', 'arquivo', 'arquivo']);
    expect(listagem.links[0]).toBe('dentro');
    expect(listagem.total).toBe(11);
  });
});
