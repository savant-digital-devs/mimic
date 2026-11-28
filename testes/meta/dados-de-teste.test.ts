import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { sanearProjetos } from '../../src/principal/dados/carga-de-projetos';
import { EsquemaConfiguracoes, EsquemaJanela, EsquemaProjetos } from '../../src/principal/dados/esquemas';
import { MIGRACOES_PROJETOS, VERSAO_PROJETOS } from '../../src/principal/dados/migracoes';
import { ARQUIVO_NAO_GERADO, ARQUIVOS_DE_ICONE, ARQUIVOS_DE_LINGUAGEM, NOMES_HOSTIS, NOMES_INVISIVEIS, PASTAS_BASICO, segmentosDoCaminhoLongo } from '../dados/gerar.mjs';
import { criarDadosDoMimic, FORMATO_DE_PROJETOS, type CenarioDeDados } from '../apoio/dados-do-mimic';
import { criarProjeto } from '../apoio/projeto-de-teste';
import { pastaTemporaria } from '../apoio/temporaria';

// Parte A da tarefa 14 do plano 01 (D-111): projetos `basico` e `hostil`, e os arquivos de estado do Mimic.

const aLimpar: Array<() => Promise<void>> = [];
afterAll(async () => {
  for (const limpar of aLimpar.reverse()) await limpar();
});
async function projeto(tipo: Parameters<typeof criarProjeto>[0], opcoes?: Parameters<typeof criarProjeto>[1]) {
  const criado = await criarProjeto(tipo, opcoes);
  aLimpar.push(criado.limpar);
  return criado;
}
const longo = (caminho: string) => `\\\\?\\${caminho}`;

describe('projeto basico', () => {
  it('cria a pasta no caminho canônico e limpar apaga tudo', async () => {
    const criado = await criarProjeto('basico');
    expect(realpathSync.native(criado.pasta)).toBe(criado.pasta);
    await criado.limpar();
    expect(existsSync(criado.pasta)).toBe(false);
    await criado.limpar();
  });

  it('tem caixa mista, acentos e números para a ordenação', async () => {
    const { pasta } = await projeto('basico');
    const nomes = readdirSync(pasta);
    for (const nome of ['arquivo2.txt', 'arquivo10.txt', 'Arquivo1.txt', 'árvore.txt', 'arvore.txt', 'Zeta.txt', 'alfa.txt']) expect(nomes).toContain(nome);
    for (const pastaBasica of PASTAS_BASICO) expect(statSync(join(pasta, pastaBasica)).isDirectory()).toBe(true);
  });

  it('tem .git, arquivo oculto de verdade, arquivo ignorado e pasta vazia', async () => {
    const { pasta } = await projeto('basico');
    expect(statSync(join(pasta, '.git')).isDirectory()).toBe(true);
    expect(readFileSync(join(pasta, '.git', 'HEAD'), 'utf8')).toContain('ref: refs/heads/main');
    expect(execFileSync('attrib', [join(pasta, 'oculto.txt')], { encoding: 'utf8' })).toMatch(/\bH\b/);
    expect(readFileSync(join(pasta, '.gitignore'), 'utf8')).toContain('ignorado.log');
    expect(existsSync(join(pasta, 'ignorado.log'))).toBe(true);
    expect(readdirSync(join(pasta, 'vazia'))).toEqual([]);
  });

  it('tem um arquivo por linguagem de R-03.2 (12) e um por linha da tabela de ícones de R-02.7', async () => {
    const { pasta } = await projeto('basico');
    expect(ARQUIVOS_DE_LINGUAGEM).toHaveLength(12);
    for (const arquivo of [...ARQUIVOS_DE_LINGUAGEM, ...ARQUIVOS_DE_ICONE]) expect(statSync(join(pasta, arquivo)).isFile(), arquivo).toBe(true);
    for (const esperado of ['package.json', 'tsconfig.json', 'vite.config.ts', '.gitattributes', '.env', '.env.local', 'Dockerfile', 'docker-compose.yml', 'README.md', 'imagem.png', 'imagem.svg', 'notas.xyz', 'App.jsx', 'App.tsx'])
      expect(existsSync(join(pasta, esperado)), esperado).toBe(true);
  });

  it('somenteLeitura marca os arquivos e limpar ainda apaga', async () => {
    const criado = await criarProjeto('basico', { somenteLeitura: true });
    expect(statSync(join(criado.pasta, 'alfa.txt')).mode & 0o200).toBe(0);
    await criado.limpar();
    expect(existsSync(criado.pasta)).toBe(false);
  });

  it('cada chamada devolve uma pasta nova', async () => {
    const a = await projeto('basico');
    const b = await projeto('basico');
    expect(a.pasta).not.toBe(b.pasta);
  });
});

describe('projeto hostil', () => {
  it('a própria pasta tem espaço, acento, #, %, &, colchetes, aspas simples e emoji', async () => {
    const { pasta } = await projeto('hostil');
    const nome = pasta.split('\\').at(-1)!;
    for (const trecho of [' ', 'ó', '#', '%', '&', '[', ']', "'", '😀']) expect(nome, trecho).toContain(trecho);
  });

  it('tem pastas e arquivos com os nomes hostis do corpus, inclusive o texto de HTML', async () => {
    const { pasta } = await projeto('hostil');
    expect(NOMES_HOSTIS).toContain('&lt;img onerror&gt;.txt');
    const nomes = readdirSync(pasta);
    for (const nome of NOMES_HOSTIS) expect(nomes, nome).toContain(nome);
    expect(nomes).toContain('.pasta-com-ponto');
  });

  it('tem nomes longos e invisíveis (D-109)', async () => {
    const { pasta } = await projeto('hostil');
    const nomes = readdirSync(pasta);
    expect(NOMES_INVISIVEIS.some((n) => n.length > 100)).toBe(true);
    expect(NOMES_INVISIVEIS.some((n) => n.includes('​'))).toBe(true);
    expect(NOMES_INVISIVEIS.some((n) => n.includes('‮'))).toBe(true);
    for (const nome of NOMES_INVISIVEIS) expect(nomes).toContain(nome);
  });

  it('tem arquivo CRLF com BOM: começa com EF BB BF e tem 0D 0A', async () => {
    const { pasta } = await projeto('hostil');
    const bytes = readFileSync(join(pasta, 'crlf-com-bom.txt'));
    expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(bytes.includes(Buffer.from([0x0d, 0x0a]))).toBe(true);
  });

  it('tem caminho com mais de 260 caracteres, com o arquivo no fundo', async () => {
    const { pasta } = await projeto('hostil');
    const arquivo = join(pasta, ...segmentosDoCaminhoLongo(), 'fundo.txt');
    expect(arquivo.length).toBeGreaterThan(260);
    expect(existsSync(longo(arquivo))).toBe(true);
  });

  it('tem junção para dentro, para fora e cíclica', async () => {
    const { pasta } = await projeto('hostil');
    const para = (nome: string) => realpathSync.native(join(pasta, nome));
    expect(lstatSync(join(pasta, 'juncao-para-dentro')).isSymbolicLink()).toBe(true);
    expect(para('juncao-para-dentro')).toBe(join(pasta, 'alvo-interno'));
    expect(lstatSync(join(pasta, 'juncao-para-fora')).isSymbolicLink()).toBe(true);
    expect(para('juncao-para-fora').startsWith(pasta)).toBe(false);
    expect(readdirSync(join(pasta, 'juncao-para-fora'))).toContain('de-fora.txt');
    expect(lstatSync(join(pasta, 'ciclo', 'volta')).isSymbolicLink()).toBe(true);
    expect(para('ciclo\\volta')).toBe(pasta);
  });

  it('limpar apaga a pasta e não segue junção para pasta de fora', async () => {
    const criado = await criarProjeto('hostil');
    const sentinelaBase = pastaTemporaria('mimic-sentinela-');
    aLimpar.push(() => rm(sentinelaBase, { recursive: true, force: true }));
    const sentinela = join(sentinelaBase, 'nao-apague.txt');
    writeFileSync(sentinela, 'viva\n');
    symlinkSync(sentinelaBase, join(criado.pasta, 'juncao-extra'), 'junction');
    await criado.limpar();
    expect(existsSync(criado.pasta)).toBe(false);
    expect(readFileSync(sentinela, 'utf8')).toBe('viva\n');
  });

  it('o gerador registra em saida/ o que não deu para gerar nesta máquina, e o README é estático', () => {
    const registro = readFileSync(ARQUIVO_NAO_GERADO, 'utf8');
    expect(registro).toMatch(/Não gerável nesta máquina/);
    expect(registro).toMatch(/link simbólico de arquivo/);
    const readme = readFileSync(join('testes', 'dados', 'README.md'), 'utf8');
    expect(readme).toMatch(/Não gerável nesta máquina/);
    expect(readme).toMatch(/link simbólico de arquivo/);
    expect(readme).toContain('saida/dados-nao-gerados.md');
    expect(readme).not.toContain('gerado:inicio');
  });
});

describe('tipos da parte B', () => {
  it.each(['estados', 'grande', 'markdown', 'git:sem-commit'] as const)('%s lança "gerado na parte B"', async (tipo) => {
    await expect(criarProjeto(tipo)).rejects.toThrow('gerado na parte B');
  });
});

describe('criarDadosDoMimic', () => {
  const cenarios: CenarioDeDados[] = [
    'vazio',
    '3-projetos',
    '5-projetos',
    '9-projetos',
    'pasta-inexistente',
    'corrompido',
    'janela-fora',
    'icone-invalido',
    'autosave-desligado',
    '5-workspaces',
    'formato-4-com-tema',
    'formato-5-hostil',
  ];
  /** Os que de propósito não estão no formato atual limpo: lixo, o formato anterior e o formato 5 hostil. */
  const FORA_DO_FORMATO_LIMPO: readonly CenarioDeDados[] = ['corrompido', 'formato-4-com-tema', 'formato-5-hostil'];
  const arquivosDe = (pastaDados: string) => join(pastaDados, 'dados');
  const ler = (pastaDados: string, nome: string) => JSON.parse(readFileSync(join(arquivosDe(pastaDados), nome), 'utf8')) as unknown;
  async function gerar(cenario: CenarioDeDados) {
    const pastaDados = pastaTemporaria('mimic-dados-teste-');
    const { pastas } = await criarDadosDoMimic(cenario, pastaDados);
    aLimpar.push(async () => {
      await rm(pastaDados, { recursive: true, force: true });
      for (const p of pastas) await rm(p, { recursive: true, force: true });
    });
    return { pastaDados, pastas };
  }

  it('o formato gerado é o formato atual do código', () => {
    expect(FORMATO_DE_PROJETOS).toBe(VERSAO_PROJETOS);
  });

  it.each(cenarios.filter((c) => !FORA_DO_FORMATO_LIMPO.includes(c)))('%s passa no esquema atual de projetos sem nada descartado, preenchido nem saneado', async (cenario) => {
    const { pastaDados } = await gerar(cenario);
    const bruto = ler(pastaDados, 'projetos.json') as { projetos: unknown[] };
    const lido = EsquemaProjetos.parse(bruto);
    expect(lido.versaoEsquema).toBe(FORMATO_DE_PROJETOS);
    expect(lido).toEqual(bruto);
    expect(sanearProjetos(lido, [])).toMatchObject({ descartados: [], mudou: false });
  });

  it('vazio não tem projeto nenhum', async () => {
    const { pastaDados, pastas } = await gerar('vazio');
    expect(EsquemaProjetos.parse(ler(pastaDados, 'projetos.json'))).toMatchObject({ projetoAtivoId: null, projetos: [] });
    expect(pastas).toEqual([]);
  });

  it.each([
    ['3-projetos', 3],
    ['5-projetos', 5],
    ['9-projetos', 9],
  ] as const)('%s tem %i projetos, com pastas reais, ids únicos e o primeiro ativo', async (cenario, quantos) => {
    const { pastaDados, pastas } = await gerar(cenario);
    const lido = EsquemaProjetos.parse(ler(pastaDados, 'projetos.json'));
    expect(lido.projetos).toHaveLength(quantos);
    expect(pastas).toHaveLength(quantos);
    expect(new Set(lido.projetos.map((p) => p.id)).size).toBe(quantos);
    expect(lido.projetoAtivoId).toBe(lido.projetos[0]!.id);
    lido.projetos.forEach((p, i) => {
      expect(p.pastas).toHaveLength(1);
      expect(p.pastas[0]!.caminho).toBe(pastas[i]);
      expect(statSync(pastas[i]!).isDirectory()).toBe(true);
      expect(existsSync(join(pastas[i]!, 'package.json'))).toBe(true);
    });
  });

  it('3-projetos tem nomes e cores diferentes', async () => {
    const { pastaDados } = await gerar('3-projetos');
    const lido = EsquemaProjetos.parse(ler(pastaDados, 'projetos.json'));
    expect(lido.projetos.map((p) => p.nomeExibicao)).toEqual(['Loja', 'Blog', 'Notas']);
    expect(lido.projetos.map((p) => p.cor)).toEqual(['c1', 'c2', 'c3']);
  });

  it('9-projetos repete cor a partir do nono', async () => {
    const { pastaDados } = await gerar('9-projetos');
    const cores = EsquemaProjetos.parse(ler(pastaDados, 'projetos.json')).projetos.map((p) => p.cor);
    expect(cores[8]).toBe(cores[0]);
    expect(new Set(cores.slice(0, 8)).size).toBe(8);
  });

  it('pasta-inexistente tem um projeto cuja pasta não existe e os demais existem', async () => {
    const { pastaDados, pastas } = await gerar('pasta-inexistente');
    const lido = EsquemaProjetos.parse(ler(pastaDados, 'projetos.json'));
    expect(lido.projetos.length).toBeGreaterThanOrEqual(2);
    const existem = lido.projetos.map((p) => existsSync(p.pastas[0]!.caminho));
    expect(existem.filter((e) => !e)).toHaveLength(1);
    expect(existem.filter((e) => e)).toHaveLength(lido.projetos.length - 1);
    expect(pastas).toHaveLength(lido.projetos.length);
  });

  it('corrompido grava lixo nos três arquivos', async () => {
    const { pastaDados } = await gerar('corrompido');
    for (const nome of ['projetos.json', 'configuracoes.json', 'janela.json']) {
      const texto = readFileSync(join(arquivosDe(pastaDados), nome), 'utf8');
      expect(() => JSON.parse(texto), nome).toThrow();
    }
  });

  it('janela-fora grava posição fora de qualquer monitor, dentro do que o esquema aceita', async () => {
    const { pastaDados } = await gerar('janela-fora');
    const janela = EsquemaJanela.parse(ler(pastaDados, 'janela.json'));
    expect(janela.x).toBeGreaterThanOrEqual(20000);
    expect(janela.y).toBeGreaterThanOrEqual(20000);
    expect(EsquemaProjetos.parse(ler(pastaDados, 'projetos.json')).projetos).toHaveLength(1);
  });

  it('icone-invalido grava mapeamento de ícone inválido, que o esquema atual tolera', async () => {
    const { pastaDados } = await gerar('icone-invalido');
    const bruto = ler(pastaDados, 'configuracoes.json') as Record<string, unknown>;
    expect(typeof bruto['icones']).not.toBe('boolean');
    expect(EsquemaConfiguracoes.parse(bruto).icones).toEqual({});
  });

  it('autosave-desligado grava o salvamento automático desligado de forma explícita', async () => {
    const { pastaDados } = await gerar('autosave-desligado');
    const bruto = ler(pastaDados, 'configuracoes.json') as Record<string, unknown>;
    expect(bruto['salvamentoAutomatico']).toBe(false);
    expect(EsquemaConfiguracoes.parse(bruto).salvamentoAutomatico).toBe(false);
  });

  it('5-workspaces tem 5 workspaces abertos com temas, cores e ícones próprios, o primeiro com 2 projetos e ativo', async () => {
    const { pastaDados, pastas } = await gerar('5-workspaces');
    const lido = EsquemaProjetos.parse(ler(pastaDados, 'projetos.json'));
    expect(lido.workspaces.map((w) => [w.id, w.tema, w.cor, w.icone, w.aberto])).toEqual([
      ['w1', 'trabalho', 'c1', 'pasta', true],
      ['w2', 'free', 'c2', 'react', true],
      ['w3', 'pessoal', 'c3', 'python', true],
      ['w4', 'padrao', 'c4', 'docker', true],
      ['w5', 'padrao', 'c5', 'git', true],
    ]);
    expect(lido.projetos.map((p) => [p.id, p.workspaceId, p.cor])).toEqual([
      ['p1', 'w1', 'c1'],
      ['p2', 'w1', 'c2'],
      ['p3', 'w2', 'c1'],
      ['p4', 'w3', 'c1'],
      ['p5', 'w4', 'c1'],
      ['p6', 'w5', 'c1'],
    ]);
    expect([lido.projetoAtivoId, lido.workspaceAtivoId]).toEqual(['p1', 'w1']);
    for (const pasta of pastas) expect(statSync(pasta).isDirectory()).toBe(true);
  });

  it('formato-4-com-tema está no formato 4, com 3 abertos e o segundo ativo no tema Free, e migra para Geral', async () => {
    const { pastaDados } = await gerar('formato-4-com-tema');
    const bruto = ler(pastaDados, 'projetos.json') as { versaoEsquema: number; projetoAtivoId: string; projetos: { interface: { tema?: string }; workspaceId?: unknown }[] };
    expect(bruto.versaoEsquema).toBe(4);
    expect(bruto.projetoAtivoId).toBe('p2');
    expect(bruto.projetos.map((p) => p.interface.tema)).toEqual([undefined, 'free', undefined]);
    expect(bruto.projetos.every((p) => !('workspaceId' in p))).toBe(true);
    const migrado = EsquemaProjetos.parse(MIGRACOES_PROJETOS[4]!(bruto));
    expect(migrado.workspaces).toMatchObject([{ id: 'geral', tema: 'free', ultimoProjetoAtivoId: 'p2' }]);
    expect(migrado.projetos.map((p) => p.workspaceId)).toEqual(['geral', 'geral', 'geral']);
  });

  it('formato-5-hostil tem cada campo hostil de CA-17.21, e o saneamento corrige só eles', async () => {
    const { pastaDados } = await gerar('formato-5-hostil');
    const bruto = ler(pastaDados, 'projetos.json') as Record<string, unknown>;
    expect(bruto.versaoEsquema).toBe(FORMATO_DE_PROJETOS);
    const lido = EsquemaProjetos.parse(bruto);
    const saneado = sanearProjetos(lido, []);
    expect([...saneado.descartados].sort()).toEqual(['projetos[2].workspaceId', 'workspaceAtivoId', 'workspaces[0].ultimoProjetoAtivoId']);
    expect(saneado.projetos.workspaces.map((w) => [w.id, w.icone, w.tema, w.ultimoProjetoAtivoId])).toEqual([
      ['w1', 'pasta', 'trabalho', null],
      ['w2', 'react', 'padrao', 'p4'],
    ]);
    expect(saneado.projetos.projetos.map((p) => p.workspaceId)).toEqual(['w1', 'w1', 'w1', 'w2']);
    expect(saneado.projetos.workspaceAtivoId).toBe('w2');
    // O ícone e o tema hostis são do esquema: estão no bruto e não no lido.
    const workspacesBrutos = bruto.workspaces as { icone: string; tema: string }[];
    expect([workspacesBrutos[0]!.icone, workspacesBrutos[1]!.tema]).toEqual(['icone-que-nao-existe', 'neon']);
  });
});
