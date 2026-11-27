import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  conferirCobertura,
  descreverProblema,
  fatiasDoIndice,
  idsDaSpec,
  lerAuditorias,
  lerEstadoDasFatias,
  lerFatiasFechadas,
  lerResultados,
  NUMERO_DE_FATIAS,
  testesDoCodigo,
  TIPOS_DE_CLAUSULA,
  type Manifesto,
} from '../../scripts/apoio/criterios.mjs';
import { pastaTemporaria } from '../apoio/temporaria';

// Regras do índice (planos/00-indice.md, "Como um critério é dado como entregue"): o manifesto testes/criterios.json lista,
// por critério da spec, as cláusulas com arquivo, título exato, tipo e a fatia que fecha cada uma. Este teste falha se faltar
// um ID da spec; se uma cláusula de fatia fechada (estado.json, ou a fatia em fechamento por MIMIC_FATIA_FECHANDO) não tiver
// teste, tiver teste pulado ou sem asserção; e, com os relatórios (MIMIC_COBERTURA_RELATORIOS=1, última etapa da verificação),
// se o teste não rodou, falhou ou foi pulado; cláusula manual exige registro datado em auditorias/ ou lacuna declarada.

const RAIZ = resolve('.');
const spec = readFileSync(resolve('docs', 'produto', 'spec.md'), 'utf8');
const indice = readFileSync(resolve('docs', 'produto', 'planos', '00-indice.md'), 'utf8');
const manifesto = JSON.parse(readFileSync(resolve('testes', 'criterios.json'), 'utf8')) as Manifesto;
const ARQUIVO_DE_ESTADO = resolve('docs', 'produto', 'planos', 'estado.json');
// Contagens lidas dos próprios documentos, sem número fixo: toda linha de critério da spec (`- CA-xx.n`, com ou sem dois-pontos
// depois do ID) e toda linha de fatia do índice (`- NN `).
const LINHAS_DE_CRITERIO = spec.split(/\r?\n/).filter((linha) => /^- CA-[A-Z0-9]+\.\d+[: ]/.test(linha)).length;
const FATIAS_NO_INDICE = [...indice.matchAll(/^- (\d{2}) /gm)].map((achado) => Number(achado[1]));

const lerFonteDoRepositorio = (arquivo: string): string | null => {
  const caminho = resolve(RAIZ, arquivo);
  return arquivo !== '' && existsSync(caminho) ? readFileSync(caminho, 'utf8') : null;
};

describe('CA-G.13: manifesto de critérios', () => {
  const ids = idsDaSpec(spec);

  it('a spec tem um critério por linha de critério e o manifesto lista exatamente os mesmos IDs', () => {
    expect(LINHAS_DE_CRITERIO).toBeGreaterThan(0);
    expect(ids.size).toBe(LINHAS_DE_CRITERIO);
    expect(Object.keys(manifesto).filter((chave) => !chave.startsWith('_')).sort()).toEqual([...ids.keys()].sort());
  });

  it('fechaNaFatia de cada critério é a fatia do índice', () => {
    const doIndice = fatiasDoIndice(indice, ids);
    expect(doIndice.size).toBe(ids.size);
    const divergentes = [...doIndice].filter(([ca, fatia]) => manifesto[ca]?.fechaNaFatia !== fatia).map(([ca, fatia]) => `${ca}: índice ${fatia}, manifesto ${manifesto[ca]?.fechaNaFatia}`);
    expect(divergentes).toEqual([]);
  });

  it('as cláusulas das fatias 01 e 02 e as antecipadas estão no manifesto, com as parciais da D-104', () => {
    const fechamEm = (fatia: number) => Object.entries(manifesto).filter(([chave, c]) => !chave.startsWith('_') && c.fechaNaFatia === fatia);
    for (const [ca, criterio] of [...fechamEm(1), ...fechamEm(2)]) expect(criterio.clausulas.length, ca).toBeGreaterThan(0);
    for (const ca of ['CA-06.9', 'CA-06.10', 'CA-D.2', 'CA-D.3', 'CA-D.4', 'CA-C.2']) {
      expect(manifesto[ca]!.clausulas.some((c) => c.fatia === manifesto[ca]!.fechaNaFatia && c.fatia > 2), ca).toBe(true);
    }
    const parciais = Object.entries(manifesto)
      .filter(([chave]) => !chave.startsWith('_'))
      .flatMap(([, c]) => c.clausulas.filter((cl) => cl.parcial !== undefined));
    expect(parciais.length).toBeGreaterThan(0);
    for (const clausula of parciais) expect(clausula.parcial).toBe('D-104');
    expect(parciais.map((c) => c.texto).join(' ')).toMatch(/R-07\.1/);
    expect(parciais.map((c) => c.texto).join(' ')).toMatch(/R-01\.13/);
  });

  it('estado.json tem as fatias do índice, de 1 em diante, no formato definitivo', () => {
    const estado = lerEstadoDasFatias(readFileSync(ARQUIVO_DE_ESTADO, 'utf8'));
    expect(FATIAS_NO_INDICE).toEqual(Array.from({ length: NUMERO_DE_FATIAS }, (_, i) => i + 1));
    expect(Object.keys(estado.fatias).map(Number)).toEqual(FATIAS_NO_INDICE);
    for (const [numero, fatia] of Object.entries(estado.fatias)) {
      if (fatia.fechada) expect(existsSync(resolve('docs', 'produto', fatia.auditoria!)), `fatia ${numero}: ${fatia.auditoria}`).toBe(true);
    }
  });

  it('nenhuma cláusula de fatia fechada ou em fechamento fica sem teste, com teste pulado, sem asserção ou sem resultado', () => {
    const fechadas = lerFatiasFechadas(readFileSync(ARQUIVO_DE_ESTADO, 'utf8'), process.env);
    // Os relatórios só existem no fim da verificação (etapa "cobertura dos critérios"); na etapa meta, só as regras estáticas.
    const comRelatorios = process.env['MIMIC_COBERTURA_RELATORIOS'] === '1';
    const problemas = conferirCobertura({
      ids,
      manifesto,
      fechadas,
      lerFonte: lerFonteDoRepositorio,
      resultados: comRelatorios ? lerResultados(resolve('saida', 'relatorios'), RAIZ) : null,
      auditorias: lerAuditorias(resolve('docs', 'produto', 'auditorias')),
      pulados: new Set((JSON.parse(readFileSync(resolve('testes', 'pulados.json'), 'utf8')) as { pulados: string[] }).pulados),
      // O verificar passa o modo; rodado à mão com os relatórios e sem modo, vale o mais estrito.
      modo: (process.env['MIMIC_COBERTURA_MODO'] ?? 'entrega') as 'normal' | 'entrega',
    });
    for (const aviso of problemas.filter((p) => p.aviso)) console.warn(descreverProblema(aviso));
    expect(problemas.filter((p) => !p.aviso).map(descreverProblema)).toEqual([]);
  });
});

describe('autoteste do verificador de cobertura', () => {
  const ids = idsDaSpec('- CA-X.1 Critério de exemplo.\n- CA-X.2 Outro critério.\n');
  const fonte = [
    "import { expect, it } from 'vitest';",
    "it.skip('CA-X.1: pulado', () => { expect(1).toBe(1); });",
    "it('CA-X.1: sem asserção', () => { const x = 1; void x; });",
    "it('CA-X.1: bom', () => { expect(1).toBe(1); });",
  ].join('\n');
  const exemplo: Manifesto = {
    'CA-X.1': {
      fechaNaFatia: 9,
      clausulas: [
        { texto: 'pulado', tipo: 'unitario', arquivo: 'exemplo.test.ts', titulo: 'CA-X.1: pulado', fatia: 9 },
        { texto: 'sem asserção', tipo: 'unitario', arquivo: 'exemplo.test.ts', titulo: 'CA-X.1: sem asserção', fatia: 9 },
        { texto: 'sem teste', tipo: 'unitario', arquivo: 'exemplo.test.ts', titulo: 'CA-X.1: não existe', fatia: 9 },
        { texto: 'bom', tipo: 'unitario', arquivo: 'exemplo.test.ts', titulo: 'CA-X.1: bom', fatia: 9 },
      ],
    },
    'CA-X.2': { fechaNaFatia: 12, clausulas: [] },
  };
  const conferir = (fechadas: Set<number>, extras: Partial<Parameters<typeof conferirCobertura>[0]> = {}) =>
    conferirCobertura({ ids, manifesto: exemplo, fechadas, lerFonte: (a) => (a === 'exemplo.test.ts' ? fonte : null), resultados: null, auditorias: [], pulados: new Set(), ...extras });
  const codigos = (problemas: ReturnType<typeof conferirCobertura>) => problemas.map((p) => `${p.codigo} ${p.titulo ?? p.ca}`).sort();
  const TRES = ['pulado CA-X.1: pulado', 'sem-assercao CA-X.1: sem asserção', 'sem-teste CA-X.1: não existe'];

  it('com a fatia marcada como fechada em estado.json, acusa o teste pulado, o sem asserção e a cláusula sem teste', () => {
    const estado = JSON.stringify({ descricao: 'x', fatias: { 9: { nome: 'exemplo', fechada: true, auditoria: 'auditorias/2026-01-01-exemplo.md' } } });
    expect(codigos(conferir(lerFatiasFechadas(estado, {})))).toEqual(TRES);
  });

  it('com a fatia só em MIMIC_FATIA_FECHANDO, acusa os mesmos três sem mexer em estado.json', () => {
    const estado = JSON.stringify({ descricao: 'x', fatias: { 9: { nome: 'exemplo', fechada: false, auditoria: null } } });
    expect([...lerFatiasFechadas(estado, {})]).toEqual([]);
    expect(codigos(conferir(lerFatiasFechadas(estado, { MIMIC_FATIA_FECHANDO: '9' })))).toEqual(TRES);
  });

  it('MIMIC_FATIA_FECHANDO com valor inválido é recusada, não ignorada', () => {
    const estado = JSON.stringify({ descricao: 'x', fatias: {} });
    expect(() => lerFatiasFechadas(estado, { MIMIC_FATIA_FECHANDO: 'dois' })).toThrow(/MIMIC_FATIA_FECHANDO/);
    expect(() => lerFatiasFechadas(estado, { MIMIC_FATIA_FECHANDO: '0' })).toThrow(/MIMIC_FATIA_FECHANDO/);
  });

  it('estado.json fora do formato é recusado: fatia fechada sem auditoria, chave desconhecida, número inválido', () => {
    expect(() => lerEstadoDasFatias(JSON.stringify({ descricao: 'x', fatias: { 2: { nome: 'a', fechada: true, auditoria: null } } }))).toThrow(/auditoria/);
    expect(() => lerEstadoDasFatias(JSON.stringify({ descricao: 'x', fatias: { 2: { nome: 'a', fechada: false, auditoria: null, extra: 1 } } }))).toThrow(/extra/);
    expect(() => lerEstadoDasFatias(JSON.stringify({ descricao: 'x', fatias: { dois: { nome: 'a', fechada: false, auditoria: null } } }))).toThrow(/dois/);
    expect(() => lerEstadoDasFatias(JSON.stringify({ fechadas: [2] }))).toThrow();
  });

  it('com a fatia aberta, nada é exigido', () => {
    expect(conferir(new Set())).toEqual([]);
  });

  it('acusa ID da spec ausente, ID desconhecido, tipo inválido, fatia depois do fechamento e título sem o ID, mesmo com a fatia aberta', () => {
    const errado: Manifesto = {
      'CA-X.1': { fechaNaFatia: 9, clausulas: [{ texto: 'a', tipo: 'outro' as never, arquivo: 'a.test.ts', titulo: 'sem o código', fatia: 10 }] },
      'CA-Z.9': { fechaNaFatia: 3, clausulas: [] },
    };
    expect(codigos(conferir(new Set(), { manifesto: errado }))).toEqual([
      'fatia-depois-do-fechamento sem o código',
      'id-ausente CA-X.2',
      'id-desconhecido CA-Z.9',
      'tipo-invalido sem o código',
      'titulo-sem-id sem o código',
    ]);
  });

  it('critério de fatia fechada sem nenhuma cláusula é acusado', () => {
    expect(codigos(conferir(new Set([12])))).toEqual(['sem-clausula CA-X.2']);
  });

  it('com os relatórios, acusa o teste que não rodou, o que falhou e o pulado na execução', () => {
    const fonteBoa = ["it('CA-X.1: a', () => { expect(1).toBe(1); });", "it('CA-X.1: b', () => { expect(1).toBe(1); });", "it('CA-X.1: c', () => { expect(1).toBe(1); });", "it('CA-X.1: d', () => { expect(1).toBe(1); });"].join('\n');
    const clausula = (t: string) => ({ texto: t, tipo: 'unitario' as const, arquivo: 'e.test.ts', titulo: `CA-X.1: ${t}`, fatia: 9 });
    const problemas = conferir(new Set([9, 12]), {
      manifesto: { 'CA-X.1': { fechaNaFatia: 9, clausulas: ['a', 'b', 'c', 'd'].map(clausula) }, 'CA-X.2': { fechaNaFatia: 12, clausulas: [] } },
      lerFonte: () => fonteBoa,
      resultados: new Map([
        ['e.test.ts > CA-X.1: a', 'passou'],
        ['e.test.ts > CA-X.1: b', 'falhou'],
        ['e.test.ts > CA-X.1: c', 'pulado'],
      ]),
    });
    expect(codigos(problemas)).toEqual(['falhou CA-X.1: b', 'nao-rodou CA-X.1: d', 'pulado CA-X.1: c', 'sem-clausula CA-X.2']);
  });

  it('cláusula manual de fatia fechada exige registro datado em auditorias/ com o ID e o roteiro, ou lacuna declarada', () => {
    const manual = (lacuna?: string) => ({
      'CA-X.1': { fechaNaFatia: 9, clausulas: [{ texto: 'roteiro', tipo: 'manual' as const, arquivo: 'testes/manuais/CA-X.1.md', titulo: 'CA-X.1: roteiro', fatia: 9, ...(lacuna ? { lacuna } : {}) }] },
      'CA-X.2': { fechaNaFatia: 12, clausulas: [] },
    });
    const roteiro = () => '# CA-X.1: roteiro\n';
    expect(codigos(conferir(new Set([9]), { manifesto: manual(), lerFonte: roteiro }))).toEqual(['manual-sem-registro CA-X.1: roteiro']);
    // Registro sem data no nome não conta; com data e com o ID e o roteiro, conta.
    expect(codigos(conferir(new Set([9]), { manifesto: manual(), lerFonte: roteiro, auditorias: [{ nome: 'notas.md', texto: 'CA-X.1 testes/manuais/CA-X.1.md ok' }] }))).toEqual(['manual-sem-registro CA-X.1: roteiro']);
    expect(conferir(new Set([9]), { manifesto: manual(), lerFonte: roteiro, auditorias: [{ nome: '2026-11-20-fatia-09-1.md', texto: 'CA-X.1 (testes/manuais/CA-X.1.md): executado, passou' }] })).toEqual([]);
    expect(conferir(new Set([9]), { manifesto: manual('o Windows desta máquina não suspende'), lerFonte: roteiro })).toEqual([]);
  });

  it('modo normal: entrada-real e longo que não rodaram viram aviso; os demais tipos continuam reprovando', () => {
    const fonteBoa = ["it('CA-X.1: real', () => { expect(1).toBe(1); });", "it('CA-X.1: longo', () => { expect(1).toBe(1); });", "it('CA-X.1: e2e', () => { expect(1).toBe(1); });"].join('\n');
    const clausula = (t: string, tipo: 'entrada-real' | 'longo' | 'e2e') => ({ texto: t, tipo, arquivo: 'e.spec.ts', titulo: `CA-X.1: ${t}`, fatia: 9 });
    const entrada = (modo: 'normal' | 'entrega') => ({
      manifesto: { 'CA-X.1': { fechaNaFatia: 9, clausulas: [clausula('real', 'entrada-real'), clausula('longo', 'longo'), clausula('e2e', 'e2e')] }, 'CA-X.2': { fechaNaFatia: 12, clausulas: [] } },
      lerFonte: () => fonteBoa,
      resultados: new Map<string, 'passou' | 'pulado' | 'falhou'>(),
      modo,
    });
    const normal = conferir(new Set([9]), entrada('normal'));
    expect(normal.filter((p) => !p.aviso).map((p) => `${p.codigo} ${p.titulo}`)).toEqual(['nao-rodou CA-X.1: e2e']);
    expect(normal.filter((p) => p.aviso).map((p) => `${p.codigo} ${p.titulo}`).sort()).toEqual(['nao-rodou CA-X.1: longo', 'nao-rodou CA-X.1: real']);
    const entrega = conferir(new Set([9]), entrada('entrega'));
    expect(entrega.filter((p) => p.aviso)).toEqual([]);
    expect(codigos(entrega)).toEqual(['nao-rodou CA-X.1: e2e', 'nao-rodou CA-X.1: longo', 'nao-rodou CA-X.1: real']);
    // Falhar ou ser pulado reprova também no modo normal, mesmo nos grupos da entrega.
    const falhou = conferir(new Set([9]), { ...entrada('normal'), resultados: new Map([['e.spec.ts > CA-X.1: real', 'falhou'], ['e.spec.ts > CA-X.1: longo', 'passou'], ['e.spec.ts > CA-X.1: e2e', 'passou']]) });
    expect(codigos(falhou)).toEqual(['falhou CA-X.1: real']);
    expect(() => conferir(new Set(), { modo: 'rapido' as never })).toThrow(/modo/);
  });

  it('lacuna só vale para cláusula manual: em teste automático é acusada e não desculpa a falta do teste', () => {
    const comLacuna = (tipo: 'e2e' | 'manual') => ({
      'CA-X.1': { fechaNaFatia: 9, clausulas: [{ texto: 'x', tipo, arquivo: 'falta.spec.ts', titulo: 'CA-X.1: x', fatia: 9, lacuna: 'não deu' }] },
      'CA-X.2': { fechaNaFatia: 12, clausulas: [] },
    });
    expect(codigos(conferir(new Set(), { manifesto: comLacuna('e2e') }))).toEqual(['lacuna-fora-de-manual CA-X.1: x']);
    expect(codigos(conferir(new Set([9]), { manifesto: comLacuna('e2e') }))).toEqual(['lacuna-fora-de-manual CA-X.1: x', 'sem-teste CA-X.1: x']);
    expect(conferir(new Set([9]), { manifesto: comLacuna('manual') })).toEqual([]);
  });

  it('cláusula de fatia anterior ainda aberta é conferida quando a fatia do critério fecha', () => {
    const manifesto: Manifesto = {
      'CA-X.1': { fechaNaFatia: 9, clausulas: [{ texto: 'cedo', tipo: 'unitario', arquivo: 'exemplo.test.ts', titulo: 'CA-X.1: não existe', fatia: 4 }] },
      'CA-X.2': { fechaNaFatia: 12, clausulas: [] },
    };
    expect(codigos(conferir(new Set([9]), { manifesto }))).toEqual(['sem-teste CA-X.1: não existe']);
  });

  it('teste pulado listado em testes/pulados.json continua acusado quando cobre uma cláusula', () => {
    expect(codigos(conferir(new Set([9]), { pulados: new Set(['exemplo.test.ts > CA-X.1: pulado']) }))).toEqual(TRES);
  });
});

describe('leitura das fontes, da spec, do índice e dos relatórios', () => {
  const temporarias: string[] = [];
  afterAll(() => {
    for (const pasta of temporarias) rmSync(pasta, { recursive: true, force: true });
  });

  it('testesDoCodigo monta o título com os describe, vê skip, fixme e todo, e só conta asserção dentro do teste', () => {
    const codigo = [
      "test.describe('CA-Y.1: grupo', () => {",
      "  test('um', async () => { await expect.poll(() => 1).toBe(1); });",
      "  test.fixme('dois', async () => { expect(1).toBe(1); });",
      '});',
      "describe.skip('pulado inteiro', () => { it('três', () => { expect(1).toBe(1); }); });",
      "it.todo('quatro');",
      "it(`cinco`, () => { assert.ok(true); });",
      "it('seis', () => { const expect = 1; void expect; });",
      "const OPCOES = ['--a', '--b'] as const;",
      "it.each(OPCOES)('com %s sai', (o) => { expect(o).toBeTruthy(); });",
      "it.each(['x'])('item %s', () => { expect(1).toBe(1); });",
      "it.each(dinamico())('não entra %s', () => { expect(1).toBe(1); });",
    ].join('\n');
    expect(testesDoCodigo(codigo)).toEqual([
      { titulo: 'CA-Y.1: grupo > um', pulado: false, temAssercao: true },
      { titulo: 'CA-Y.1: grupo > dois', pulado: true, temAssercao: true },
      { titulo: 'pulado inteiro > três', pulado: true, temAssercao: true },
      { titulo: 'quatro', pulado: true, temAssercao: false },
      { titulo: 'cinco', pulado: false, temAssercao: true },
      { titulo: 'seis', pulado: false, temAssercao: false },
      { titulo: 'com --a sai', pulado: false, temAssercao: true },
      { titulo: 'com --b sai', pulado: false, temAssercao: true },
      { titulo: 'item x', pulado: false, temAssercao: true },
    ]);
  });

  it('idsDaSpec lê os critérios na ordem; fatiasDoIndice expande "a" pela ordem da spec', () => {
    const ids = idsDaSpec('- CA-01.1 um\n- CA-01.2 dois\n- CA-01.3: três, com dois-pontos\n- CA-G.1 g\n');
    expect([...ids.keys()]).toEqual(['CA-01.1', 'CA-01.2', 'CA-01.3', 'CA-G.1']);
    expect(ids.get('CA-01.3')).toBe('três, com dois-pontos');
    const doIndice = fatiasDoIndice('- 01 A. Fecham: CA-G.1. Nascem aqui: CA-01.3.\n- 04 B (`x.md`). Fecham: CA-01.1 a CA-01.2; roteiros.\n', ids);
    expect([...doIndice]).toEqual([
      ['CA-G.1', 1],
      ['CA-01.1', 4],
      ['CA-01.2', 4],
    ]);
  });

  it('lerResultados junta Vitest e Playwright pelo arquivo e título, e falha vence pulado, que vence passou', () => {
    const pasta = pastaTemporaria('mimic-cobertura-');
    temporarias.push(pasta);
    const raiz = join(pasta, 'repo');
    mkdirSync(join(raiz, 'saida', 'relatorios'), { recursive: true });
    const relatorios = join(raiz, 'saida', 'relatorios');
    writeFileSync(
      join(relatorios, 'vitest-unitario.json'),
      JSON.stringify({
        testResults: [
          {
            name: join(raiz, 'src', 'a.test.ts').replaceAll('\\', '/'),
            assertionResults: [
              { ancestorTitles: ['CA-1: grupo'], title: 'passa', status: 'passed' },
              { ancestorTitles: [], title: 'CA-1: pula', status: 'skipped' },
              { ancestorTitles: [], title: 'CA-1: todo', status: 'todo' },
            ],
          },
        ],
      }),
    );
    const especificacao = (title: string, status: string) => ({ title, file: 'e2e/b.spec.ts', ok: status !== 'unexpected', tests: [{ expectedStatus: 'passed', status, results: [] }] });
    writeFileSync(
      join(relatorios, 'playwright.json'),
      JSON.stringify({
        config: { rootDir: join(raiz, 'testes').replaceAll('\\', '/') },
        suites: [{ title: 'e2e\\b.spec.ts', file: 'e2e/b.spec.ts', specs: [especificacao('CA-2: ok', 'expected'), especificacao('CA-2: falha', 'unexpected')], suites: [{ title: 'CA-2: grupo', file: 'e2e/b.spec.ts', specs: [especificacao('pulado', 'skipped')] }] }],
      }),
    );
    // A repetição com --grep repete o teste; uma falha numa repetição vence o "passou" do relatório principal.
    writeFileSync(
      join(relatorios, 'playwright-repeticao-tempo.json'),
      JSON.stringify({ config: { rootDir: join(raiz, 'testes') }, suites: [{ title: 'e2e\\b.spec.ts', file: 'e2e/b.spec.ts', specs: [especificacao('CA-2: ok', 'unexpected')] }] }),
    );
    // Os relatórios das repetições de @tempo do Vitest (filtradas por -t) são ignorados: os demais testes aparecem pulados lá.
    writeFileSync(join(relatorios, 'repeticao-tempo-vitest-1.json'), JSON.stringify({ testResults: [{ name: join(raiz, 'src', 'a.test.ts'), assertionResults: [{ ancestorTitles: ['CA-1: grupo'], title: 'passa', status: 'skipped' }] }] }));
    writeFileSync(join(relatorios, 'outro.json'), JSON.stringify({ qualquer: 1 }));

    expect(Object.fromEntries(lerResultados(relatorios, raiz))).toEqual({
      'src/a.test.ts > CA-1: grupo > passa': 'passou',
      'src/a.test.ts > CA-1: pula': 'pulado',
      'src/a.test.ts > CA-1: todo': 'pulado',
      'testes/e2e/b.spec.ts > CA-2: ok': 'falhou',
      'testes/e2e/b.spec.ts > CA-2: falha': 'falhou',
      'testes/e2e/b.spec.ts > CA-2: grupo > pulado': 'pulado',
    });
  });

  it('os tipos de cláusula são os do plano', () => {
    expect([...TIPOS_DE_CLAUSULA]).toEqual(['unitario', 'integracao', 'e2e', 'entrada-real', 'artefato-diario', 'longo', 'manual']);
  });
});
