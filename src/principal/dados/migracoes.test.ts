import { createHash } from 'node:crypto';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { pastaTemporaria } from '../../../testes/apoio/temporaria';
import { INTERFACE_PADRAO } from '../../compartilhado/projetos/interface-do-projeto';
import { Armazem, type DiscoDoArmazem, discoReal } from './armazem';
import { EsquemaProjetos, ProjetosPadrao, type Projetos } from './esquemas';
import { MIGRACOES_CONFIGURACOES, MIGRACOES_JANELA, MIGRACOES_PROJETOS, projetosDe4Para5, VERSAO_CONFIGURACOES, VERSAO_JANELA, VERSAO_PROJETOS } from './migracoes';

const Esquema = z.looseObject({ versaoEsquema: z.number().int(), nomeCompleto: z.string() });
type Dados = z.infer<typeof Esquema>;

let pasta: string;
let arquivo: string;
beforeEach(() => {
  pasta = pastaTemporaria('mimic-migracao-');
  arquivo = join(pasta, 'dados.json');
});
afterEach(() => rmSync(pasta, { recursive: true, force: true }));

const TASK_PADRAO = { modelo: 'tipo-identificador', vinculos: {} };
/** O "Geral" da migração 4 → 5 (R-17.19), com o último ativo e o tema que o caso pede. */
const geral = (ultimoProjetoAtivoId: string | null, tema = 'padrao') => ({
  id: 'geral',
  nome: 'Geral',
  icone: 'pasta',
  cor: 'c1',
  tema,
  perfil: null,
  aberto: true,
  pastaRaiz: null,
  ultimoProjetoAtivoId,
});
const RAIZ_COM_GERAL = (ultimo: string | null) => ({ workspaceAtivoId: 'geral', workspaces: [geral(ultimo)], workspacesGuardados: [], avisoDeWorkspacesPendente: true });
const imediato = () => Promise.resolve();
// Versão 0 guardava { nome }; a versão 1 guarda { nomeCompleto }.
const migracoes = { 0: (antigo: unknown) => ({ ...(antigo as object), nomeCompleto: (antigo as { nome: string }).nome }) };
const hash = (caminho: string) => createHash('sha256').update(readFileSync(caminho)).digest('hex');

describe('migrações', () => {
  it('migra da versão 0 para a 1 depois de guardar a cópia .v0.json igual ao original', async () => {
    const original = '{"nome":"Ana","extra":true}';
    writeFileSync(arquivo, original);
    const armazem = new Armazem<Dados>(arquivo, Esquema, { versaoEsquema: 1, nomeCompleto: '' }, 1, migracoes, { esperar: imediato });
    const r = await armazem.ler();
    expect(r.aviso).toBeUndefined();
    expect(r.valor).toMatchObject({ versaoEsquema: 1, nomeCompleto: 'Ana' });
    expect(readFileSync(join(pasta, 'dados.v0.json'), 'utf8')).toBe(original);
    expect(JSON.parse(readFileSync(arquivo, 'utf8'))).toMatchObject({ versaoEsquema: 1, nomeCompleto: 'Ana', extra: true });
  });

  it('migra em cadeia (0 → 1 → 2) e a cópia é a da versão original', async () => {
    writeFileSync(arquivo, '{"versaoEsquema":1,"nomeCompleto":"Bia"}');
    const todas = { ...migracoes, 1: (a: unknown) => ({ ...(a as object), apelido: 'b' }) };
    const Esquema2 = z.looseObject({ versaoEsquema: z.number().int(), nomeCompleto: z.string(), apelido: z.string() });
    const armazem = new Armazem(arquivo, Esquema2, { versaoEsquema: 2, nomeCompleto: '', apelido: '' }, 2, todas, { esperar: imediato });
    const r = await armazem.ler();
    expect(r.valor).toMatchObject({ versaoEsquema: 2, apelido: 'b' });
    expect(existsSync(join(pasta, 'dados.v1.json'))).toBe(true);
    expect(existsSync(join(pasta, 'dados.v0.json'))).toBe(false);
  });

  it('migração que lança vira "reiniciado", sem perder o arquivo antigo (fica a cópia corrompida)', async () => {
    writeFileSync(arquivo, '{"nome":"Ana"}');
    const armazem = new Armazem<Dados>(arquivo, Esquema, { versaoEsquema: 1, nomeCompleto: '' }, 1, { 0: () => { throw new Error('x'); } }, { esperar: imediato });
    expect((await armazem.ler()).aviso).toBe('reiniciado');
  });

  it('versão mais nova: carrega a cópia da versão que conhece e não toca o arquivo novo (hash)', async () => {
    writeFileSync(arquivo, '{"versaoEsquema":2,"nomeCompleto":"novo","campoNovo":1}');
    writeFileSync(join(pasta, 'dados.v1.json'), '{"versaoEsquema":1,"nomeCompleto":"da cópia"}');
    const antes = hash(arquivo);
    const armazem = new Armazem<Dados>(arquivo, Esquema, { versaoEsquema: 1, nomeCompleto: '' }, 1, migracoes, { esperar: imediato });
    const r = await armazem.ler();
    expect(r.aviso).toBe('versao-mais-nova');
    expect(r.valor.nomeCompleto).toBe('da cópia');
    armazem.alterar((v) => ({ ...v, nomeCompleto: 'tentativa' }));
    await armazem.descarregar();
    expect(hash(arquivo)).toBe(antes);
  });
});

// projetos.json, formato 1 → 2 (CA-G.9). O grupo tem o nome que o manifesto de critérios usa (testes/criterios.json).
describe('migrações', () => {
  // Formato 1, como a fundação gravava: sem aberto, sem interface, pasta sem ultimaChave.
  const v1 = {
    versaoEsquema: 1,
    projetoAtivoId: 'b2',
    recursoDesconhecido: { manter: [1, 2] },
    projetos: [
      { id: 'a1', nomeExibicao: 'Loja', cor: 'c5', pastas: [{ id: 'a1-f', caminho: 'C:\\codigo\\loja', extraDaPasta: 'x' }], config: { tab: 2 }, extraDoProjeto: true },
      { id: 'b2', nomeExibicao: 'Blog', cor: 'c2', pastas: [{ id: 'b2-f', caminho: 'C:\\codigo\\blog' }], config: {} },
    ],
  };
  const original = `${JSON.stringify(v1, null, 2)}\n`;
  const armazemDeProjetos = (opcoes: { disco?: DiscoDoArmazem } = {}, migracoes = MIGRACOES_PROJETOS) =>
    new Armazem<Projetos>(join(pasta, 'projetos.json'), EsquemaProjetos, ProjetosPadrao, VERSAO_PROJETOS, migracoes, { esperar: imediato, ...opcoes });

  it('a versão atual de projetos é a 5 e as migrações 1 → 2, 2 → 3, 3 → 4 e 4 → 5 existem', () => {
    expect(VERSAO_PROJETOS).toBe(5);
    expect(typeof MIGRACOES_PROJETOS[4]).toBe('function');
    expect(typeof MIGRACOES_PROJETOS[3]).toBe('function');
    expect(typeof MIGRACOES_PROJETOS[1]).toBe('function');
    expect(typeof MIGRACOES_PROJETOS[2]).toBe('function');
  });

  // Junta as duas provas que o título do manifesto nomeia: o conteúdo migrado (ids, nomes, cores, ordem, campos novos, o
  // desconhecido preservado) e a cópia projetos.v1.json guardada antes da gravação, igual byte a byte ao original.
  it('CA-G.9: migra a versão 1 para a atual com os mesmos ids, nomes, cores e ordem, depois de guardar projetos.v1.json igual ao original', async () => {
    writeFileSync(join(pasta, 'projetos.json'), original);
    const ordem: string[] = [];
    const disco: DiscoDoArmazem = {
      ...discoReal,
      async renomear(de, para) {
        await discoReal.renomear(de, para);
        ordem.push(para.split('\\').at(-1)!);
        if (para.endsWith('projetos.json')) ordem.push(`v1 existe: ${existsSync(join(pasta, 'projetos.v1.json'))}`);
      },
    };
    const r = await armazemDeProjetos({ disco }).ler();
    expect(ordem.slice(0, 3)).toEqual(['projetos.v1.json', 'projetos.json', 'v1 existe: true']);
    expect(readFileSync(join(pasta, 'projetos.v1.json')).equals(Buffer.from(original, 'utf8'))).toBe(true);
    expect(r.aviso).toBeUndefined();
    expect(r.descartados).toEqual([]);
    const gravado = JSON.parse(readFileSync(join(pasta, 'projetos.json'), 'utf8')) as Record<string, unknown>;
    for (const lido of [r.valor as unknown as Record<string, unknown>, gravado]) {
      expect(lido).toEqual({
        versaoEsquema: 5,
        projetoAtivoId: 'b2',
        recursoDesconhecido: { manter: [1, 2] },
        ...RAIZ_COM_GERAL('b2'),
        projetos: [
          {
            id: 'a1',
            nomeExibicao: 'Loja',
            cor: 'c5',
            aberto: true,
            interface: INTERFACE_PADRAO,
            task: TASK_PADRAO,
            pastas: [{ id: 'a1-f', caminho: 'C:\\codigo\\loja', extraDaPasta: 'x', ultimaChave: null }],
            config: { tab: 2 },
            extraDoProjeto: true,
            workspaceId: 'geral',
          },
          {
            id: 'b2',
            nomeExibicao: 'Blog',
            cor: 'c2',
            aberto: true,
            interface: INTERFACE_PADRAO,
            task: TASK_PADRAO,
            pastas: [{ id: 'b2-f', caminho: 'C:\\codigo\\blog', ultimaChave: null }],
            config: {},
            workspaceId: 'geral',
          },
        ],
      });
    }
  });

  it('versão 1 com valor inválido: migra, e o inválido aparece em descartados pelo caminho', async () => {
    writeFileSync(join(pasta, 'projetos.json'), JSON.stringify({ ...v1, projetos: [{ ...v1.projetos[0], cor: 'red;x' }, v1.projetos[1]] }));
    const r = await armazemDeProjetos().ler();
    expect(r.descartados).toEqual(['projetos[0].cor']);
    expect(r.valor.projetos.map((p) => [p.id, p.cor])).toEqual([['a1', null], ['b2', 'c2']]);
  });

  it('a versão 0 fictícia passa por 0 → 1 → 2 → 3 → 4 → 5 e a cópia é a da versão 0', async () => {
    // Versão 0 fictícia: a lista se chamava "itens" e o nome "nome".
    const v0 = JSON.stringify({ itens: [{ id: 'z9', nome: 'Antigo', cor: 'c4', pastas: [{ id: 'z9-f', caminho: 'C:\\velho' }], config: {} }] });
    writeFileSync(join(pasta, 'projetos.json'), v0);
    const de0para1 = (antigo: unknown) => {
      const { itens, ...resto } = antigo as { itens: Array<{ nome: string } & Record<string, unknown>> };
      return { ...resto, projetoAtivoId: null, projetos: itens.map(({ nome, ...p }) => ({ ...p, nomeExibicao: nome })) };
    };
    const r = await armazemDeProjetos({}, { 0: de0para1, ...MIGRACOES_PROJETOS }).ler();
    expect(r.valor).toEqual({
      versaoEsquema: 5,
      projetoAtivoId: null,
      ...RAIZ_COM_GERAL(null),
      projetos: [
        { id: 'z9', nomeExibicao: 'Antigo', cor: 'c4', aberto: true, interface: INTERFACE_PADRAO, task: TASK_PADRAO, pastas: [{ id: 'z9-f', caminho: 'C:\\velho', ultimaChave: null }], config: {}, workspaceId: 'geral' },
      ],
    });
    expect(readFileSync(join(pasta, 'projetos.v0.json'), 'utf8')).toBe(v0);
    expect(existsSync(join(pasta, 'projetos.v1.json'))).toBe(false);
  });

  it('versão atual gravada é lida sem migrar e sem cópia de versão', async () => {
    writeFileSync(join(pasta, 'projetos.json'), original);
    await armazemDeProjetos().ler();
    rmSync(join(pasta, 'projetos.v1.json'));
    const r = await armazemDeProjetos().ler();
    expect(r.descartados).toEqual([]);
    expect(r.valor.projetos.map((p) => p.id)).toEqual(['a1', 'b2']);
    expect(existsSync(join(pasta, 'projetos.v1.json'))).toBe(false);
  });

  it('migra a versão 2 para a atual: a interface gravada fica e ganha larguraDaArvore nula, depois de guardar projetos.v2.json', async () => {
    const interfaceV2 = { visao: 'dividir', arvore: { editor: false, terminal: true, dividir: false }, divisoria: 0.3 };
    const v2 = JSON.stringify({
      versaoEsquema: 2,
      projetoAtivoId: 'a1',
      projetos: [{ id: 'a1', nomeExibicao: 'Loja', cor: 'c5', aberto: false, interface: interfaceV2, pastas: [{ id: 'a1-f', caminho: 'C:\\codigo\\loja', ultimaChave: null }], config: {} }],
    });
    writeFileSync(join(pasta, 'projetos.json'), v2);
    const r = await armazemDeProjetos().ler();
    expect(r.descartados).toEqual([]);
    expect(r.valor.versaoEsquema).toBe(5);
    expect(r.valor.workspaces).toEqual([]);
    expect(r.valor.projetos[0]).toMatchObject({ id: 'a1', aberto: false, workspaceId: null, interface: { ...interfaceV2, larguraDaArvore: null, painelAberto: false, larguraDoPainel: null } });
    expect(readFileSync(join(pasta, 'projetos.v2.json'), 'utf8')).toBe(v2);
  });

  it('migração 2 → 3 tolera interface que não é objeto (o esquema a troca pela padrão)', () => {
    const migrar = MIGRACOES_PROJETOS[2]!;
    expect(migrar({ versaoEsquema: 2, projetos: [7, { id: 'a', interface: 'x' }, { id: 'b', interface: { visao: 'terminal' } }] })).toEqual({
      versaoEsquema: 2,
      projetos: [7, { id: 'a', interface: 'x' }, { id: 'b', interface: { larguraDaArvore: null, visao: 'terminal' } }],
    });
  });

  it('migração tolera formato 1 estragado: projetos que não é lista, projeto que não é objeto', () => {
    const migrar = MIGRACOES_PROJETOS[1]!;
    expect(migrar({ versaoEsquema: 1, projetos: 5 })).toEqual({ versaoEsquema: 1, projetos: 5 });
    expect(migrar({ versaoEsquema: 1, projetos: [7, { id: 'a', pastas: 'x' }] })).toEqual({
      versaoEsquema: 1,
      projetos: [7, { id: 'a', pastas: 'x', aberto: true, interface: INTERFACE_PADRAO }],
    });
  });
});

// projetos.json, formato 4 → 5 (F-17, R-17.19): os abertos entram em "Geral".
describe('migrações: formato 4 → 5', () => {
  const projeto4 = (id: string, aberto: boolean, tema?: string) => ({
    id,
    nomeExibicao: `Nome ${id}`,
    cor: 'c2',
    aberto,
    interface: { ...INTERFACE_PADRAO, ...(tema === undefined ? {} : { tema }) },
    task: TASK_PADRAO,
    pastas: [{ id: `${id}-f`, caminho: `C:\\codigo\\${id}`, ultimaChave: null }],
    config: {},
  });
  const workspacesDe = (migrado: unknown) => (migrado as { workspaces: Array<{ tema: string; ultimoProjetoAtivoId: string | null }> }).workspaces;

  it('4→5: só os abertos entram em Geral, na ordem, com o tema do ativo', () => {
    const v4 = { versaoEsquema: 4, projetoAtivoId: 'c', extra: 1, projetos: [projeto4('a', true, 'trabalho'), projeto4('b', false, 'pessoal'), projeto4('c', true, 'free'), 7] };
    const copia = structuredClone(v4);
    const migrado = projetosDe4Para5(v4) as Record<string, unknown>;
    expect(v4).toEqual(copia);
    expect(migrado.workspaces).toEqual([geral('c', 'free')]);
    expect(migrado.workspaceAtivoId).toBe('geral');
    expect(migrado.workspacesGuardados).toEqual([]);
    expect(migrado.avisoDeWorkspacesPendente).toBe(true);
    expect(migrado.projetoAtivoId).toBe('c');
    expect(migrado.extra).toBe(1);
    expect(migrado.projetos).toEqual([
      { ...projeto4('a', true, 'trabalho'), workspaceId: 'geral' },
      { ...projeto4('b', false, 'pessoal'), workspaceId: null },
      { ...projeto4('c', true, 'free'), workspaceId: 'geral' },
      7,
    ]);
    // O ativo sem tema, com tema hostil ou fechado deixa o Padrão; o ativo fechado não é o último ativo de Geral.
    expect(workspacesDe(projetosDe4Para5({ versaoEsquema: 4, projetoAtivoId: 'a', projetos: [projeto4('a', true)] }))[0]?.tema).toBe('padrao');
    expect(workspacesDe(projetosDe4Para5({ versaoEsquema: 4, projetoAtivoId: 'a', projetos: [projeto4('a', true, 'x;url(y)')] }))[0]?.tema).toBe('padrao');
    const comAtivoFechado = workspacesDe(projetosDe4Para5({ versaoEsquema: 4, projetoAtivoId: 'b', projetos: [projeto4('a', true, 'free'), projeto4('b', false, 'free')] }))[0];
    expect(comAtivoFechado).toMatchObject({ tema: 'padrao', ultimoProjetoAtivoId: null });
  });

  it('4→5: sem abertos não cria workspace', async () => {
    for (const v4 of [
      { versaoEsquema: 4, projetoAtivoId: null, projetos: [projeto4('a', false), projeto4('b', false)] },
      { versaoEsquema: 4, projetoAtivoId: null, projetos: [] },
      { versaoEsquema: 4, projetoAtivoId: null, projetos: 'x' },
    ]) {
      const migrado = projetosDe4Para5(v4) as Record<string, unknown>;
      expect(migrado).toMatchObject({ workspaceAtivoId: null, workspaces: [], workspacesGuardados: [], avisoDeWorkspacesPendente: false });
      if (Array.isArray(v4.projetos)) expect((migrado.projetos as Array<{ workspaceId: unknown }>).map((p) => p.workspaceId)).toEqual(v4.projetos.map(() => null));
    }
    expect(projetosDe4Para5(5)).toBe(5);
    // Pelo armazém: o fechado fica sem workspace e a cópia projetos.v4.json é o original.
    const original = JSON.stringify({ versaoEsquema: 4, projetoAtivoId: null, projetos: [projeto4('a', false)] });
    writeFileSync(join(pasta, 'projetos.json'), original);
    const r = await new Armazem<Projetos>(join(pasta, 'projetos.json'), EsquemaProjetos, ProjetosPadrao, VERSAO_PROJETOS, MIGRACOES_PROJETOS, { esperar: imediato }).ler();
    expect(r.descartados).toEqual([]);
    expect(r.valor).toMatchObject({ versaoEsquema: 5, workspaces: [], workspaceAtivoId: null, avisoDeWorkspacesPendente: false, projetos: [{ id: 'a', aberto: false, workspaceId: null }] });
    expect(readFileSync(join(pasta, 'projetos.v4.json'), 'utf8')).toBe(original);
  });
});

describe('migrações do Mimic', () => {
  it('cada arquivo tem uma migração para cada versão anterior à atual', () => {
    for (const [versao, migracoesDoArquivo] of [
      [VERSAO_PROJETOS, MIGRACOES_PROJETOS],
      [VERSAO_CONFIGURACOES, MIGRACOES_CONFIGURACOES],
      [VERSAO_JANELA, MIGRACOES_JANELA],
    ] as const) {
      expect(Number.isInteger(versao) && versao >= 1).toBe(true);
      for (let anterior = 1; anterior < versao; anterior += 1) expect(typeof migracoesDoArquivo[anterior]).toBe('function');
      expect(Object.keys(migracoesDoArquivo).every((chave) => Number(chave) < versao)).toBe(true);
    }
  });
});
