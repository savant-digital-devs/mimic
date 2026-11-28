import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pastaTemporaria } from '../../../testes/apoio/temporaria';
import { INTERFACE_PADRAO } from '../../compartilhado/projetos/interface-do-projeto';
import { LIMITE_DO_NOME } from '../../compartilhado/projetos/regras';
import { Armazem } from './armazem';
import { saneamentoNaLeitura, sanearProjetos } from './carga-de-projetos';
import { EsquemaProjetos, ProjetosPadrao, type Projetos } from './esquemas';
import { MIGRACOES_PROJETOS, VERSAO_PROJETOS } from './migracoes';

type Projeto = Projetos['projetos'][number];
type Workspace = Projetos['workspaces'][number];

function workspace(id: string, opcoes: Partial<Workspace> = {}): Workspace {
  return { id, nome: `W ${id}`, icone: 'pasta', cor: 'c1', tema: 'padrao', perfil: null, aberto: true, pastaRaiz: null, ultimoProjetoAtivoId: null, ...opcoes };
}

function projeto(
  id: string,
  opcoes: { cor?: Projeto['cor']; aberto?: boolean; nome?: string; caminhos?: string[]; chaves?: (string | null)[]; workspaceId?: string | null } = {},
): Projeto {
  const caminhos = opcoes.caminhos ?? [`C:\\codigo\\${id}`];
  return {
    id,
    nomeExibicao: opcoes.nome ?? `Nome ${id}`,
    cor: opcoes.cor === undefined ? 'c1' : opcoes.cor,
    aberto: opcoes.aberto ?? true,
    interface: INTERFACE_PADRAO,
    task: { modelo: 'tipo-identificador', vinculos: {} },
    pastas: caminhos.map((caminho, i) => ({ id: `${id}-f${i}`, caminho, ultimaChave: opcoes.chaves?.[i] ?? null })),
    config: {},
    workspaceId: opcoes.workspaceId === undefined ? 'w1' : opcoes.workspaceId,
  };
}
/** Por padrão, um workspace aberto (`w1`), ativo, com todos os projetos. */
const lista = (projetos: Projeto[], projetoAtivoId: string | null = null, raiz: Partial<Projetos> = {}): Projetos => ({
  versaoEsquema: 5,
  projetoAtivoId,
  projetos,
  workspaceAtivoId: 'w1',
  workspaces: [workspace('w1')],
  workspacesGuardados: [],
  avisoDeWorkspacesPendente: false,
  ...raiz,
});

describe('sanearProjetos: dado limpo', () => {
  it('não muda nada, não acrescenta descartados e devolve os do armazém', () => {
    const lido = lista([projeto('a', { cor: 'c1' }), projeto('b', { cor: 'c2' }), projeto('c', { cor: null, aberto: false })], 'b');
    const r = sanearProjetos(lido, ['projetos[9].cor']);
    expect(r).toEqual({ projetos: lido, descartados: ['projetos[9].cor'], mudou: false });
  });

  it('não altera o objeto recebido', () => {
    const lido = lista([projeto('a', { cor: null })]);
    const copia = structuredClone(lido);
    sanearProjetos(lido, []);
    expect(lido).toEqual(copia);
  });
});

describe('sanearProjetos: regra única da cor', () => {
  it('cor nula entre c1 e c2 → c3', () => {
    const r = sanearProjetos(lista([projeto('a', { cor: 'c1' }), projeto('b', { cor: null }), projeto('c', { cor: 'c2' })]), []);
    expect(r.projetos.projetos.map((p) => p.cor)).toEqual(['c1', 'c3', 'c2']);
    expect(r.descartados).toEqual(['projetos[1].cor']);
    expect(r.mudou).toBe(true);
  });

  it('duas nulas com c1 em uso → c2 e c3, em ordem da barra', () => {
    const r = sanearProjetos(lista([projeto('a', { cor: null }), projeto('b', { cor: 'c1' }), projeto('c', { cor: null })]), []);
    expect(r.projetos.projetos.map((p) => p.cor)).toEqual(['c2', 'c1', 'c3']);
    expect(r.descartados).toEqual(['projetos[0].cor', 'projetos[2].cor']);
    expect(r.mudou).toBe(true);
  });

  it('cor de projeto fechado não conta como em uso; projeto fechado com cor nula continua nulo', () => {
    const r = sanearProjetos(lista([projeto('a', { cor: 'c1', aberto: false }), projeto('b', { cor: null }), projeto('c', { cor: null, aberto: false })]), []);
    expect(r.projetos.projetos.map((p) => p.cor)).toEqual(['c1', 'c1', null]);
  });

  it('com as 8 em uso, vale proximaCor (a menos usada, empate pela menor)', () => {
    const cheias = (['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8'] as const).map((cor, i) => projeto(`p${i}`, { cor }));
    const r = sanearProjetos(lista([...cheias, projeto('x', { cor: 'c1' }), projeto('n', { cor: null })]), []);
    expect(r.projetos.projetos.at(-1)?.cor).toBe('c2');
  });
});

describe('sanearProjetos: aberto', () => {
  it('projeto aberto sem pasta válida (pastas: []) fica fechado', () => {
    const r = sanearProjetos(lista([projeto('a'), { ...projeto('b', { cor: 'c2' }), pastas: [] }]), []);
    expect(r.projetos.projetos.map((p) => p.aberto)).toEqual([true, false]);
    expect(r.descartados).toEqual(['projetos[1].aberto']);
    expect(r.mudou).toBe(true);
  });

  it('projeto fechado sem pasta continua como está, sem acusar', () => {
    const r = sanearProjetos(lista([{ ...projeto('a', { aberto: false }), pastas: [] }]), []);
    expect(r.mudou).toBe(false);
    expect(r.descartados).toEqual([]);
  });

  it('id repetido: fica o primeiro, o seguinte é tirado', () => {
    const r = sanearProjetos(lista([projeto('a', { cor: 'c1' }), projeto('b', { cor: 'c2' }), projeto('a', { cor: 'c3', caminhos: ['C:\\outra'] })]), []);
    expect(r.projetos.projetos.map((p) => [p.id, p.cor])).toEqual([
      ['a', 'c1'],
      ['b', 'c2'],
    ]);
    expect(r.descartados).toEqual(['projetos[2]']);
    expect(r.mudou).toBe(true);
  });

  it('mesma pasta (caminho de exibição sem caixa) em dois abertos: o segundo fica fechado', () => {
    const r = sanearProjetos(lista([projeto('a', { caminhos: ['C:\\Codigo\\Loja'] }), projeto('b', { cor: 'c2', caminhos: ['c:\\codigo\\loja\\'] })]), []);
    expect(r.projetos.projetos.map((p) => p.aberto)).toEqual([true, false]);
    expect(r.descartados).toEqual(['projetos[1].aberto']);
    expect(r.mudou).toBe(true);
  });

  it('mesma pasta pela ultimaChave, com caminhos de exibição diferentes (unidade mapeada): o segundo fica fechado', () => {
    const r = sanearProjetos(
      lista([projeto('a', { caminhos: ['Z:\\loja'], chaves: ['C:\\codigo\\loja'] }), projeto('b', { cor: 'c2', caminhos: ['C:\\codigo\\loja-atalho'], chaves: ['C:\\codigo\\loja'] })]),
      [],
    );
    expect(r.projetos.projetos.map((p) => p.aberto)).toEqual([true, false]);
    expect(r.descartados).toEqual(['projetos[1].aberto']);
  });

  it('D-107: mesmo caminho de exibição com ultimaChave diferentes (unidade remapeada) NÃO conflita', () => {
    const r = sanearProjetos(lista([projeto('a', { caminhos: ['Z:\\proj'], chaves: ['C:\\um\\proj'] }), projeto('b', { cor: 'c2', caminhos: ['z:\\PROJ'], chaves: ['D:\\outro\\proj'] })]), []);
    expect(r.projetos.projetos.map((p) => p.aberto)).toEqual([true, true]);
    expect(r.mudou).toBe(false);
  });

  it('D-107: caminhos aninhados com ultimaChave sem relação NÃO conflitam (as chaves valem)', () => {
    const r = sanearProjetos(lista([projeto('a', { caminhos: ['Z:\\proj'], chaves: ['C:\\um'] }), projeto('b', { cor: 'c2', caminhos: ['Z:\\proj\\sub'], chaves: ['D:\\dois'] })]), []);
    expect(r.mudou).toBe(false);
  });

  it('D-107: só um lado com ultimaChave → compara o caminho de exibição, sem caixa', () => {
    const r = sanearProjetos(lista([projeto('a', { caminhos: ['C:\\Codigo\\X'], chaves: ['C:\\codigo\\x'] }), projeto('b', { cor: 'c2', caminhos: ['c:\\codigo\\x'] })]), []);
    expect(r.projetos.projetos.map((p) => p.aberto)).toEqual([true, false]);
  });

  it('mesma pasta num aberto e num fechado não é conflito', () => {
    const r = sanearProjetos(lista([projeto('a', { aberto: false }), projeto('b', { cor: 'c2', caminhos: ['C:\\codigo\\a'] })]), []);
    expect(r.mudou).toBe(false);
  });

  it.each([
    ['o de dentro vem depois', ['C:\\codigo'], ['C:\\codigo\\loja']],
    ['o de fora vem depois', ['C:\\codigo\\loja'], ['C:\\CODIGO']],
  ])('projetos aninhados (%s): o que vem depois na ordem fica fechado', (_caso, primeiro, segundo) => {
    const r = sanearProjetos(lista([projeto('a', { caminhos: primeiro }), projeto('b', { cor: 'c2', caminhos: segundo })], 'a'), []);
    expect(r.projetos.projetos.map((p) => p.aberto)).toEqual([true, false]);
    expect(r.descartados).toEqual(['projetos[1].aberto']);
    expect(r.mudou).toBe(true);
  });

  it('aninhados pela ultimaChave', () => {
    const r = sanearProjetos(lista([projeto('a', { caminhos: ['Z:\\'.concat('x')], chaves: ['C:\\codigo'] }), projeto('b', { cor: 'c2', caminhos: ['Y:\\y'], chaves: ['C:\\codigo\\loja'] })]), []);
    expect(r.projetos.projetos.map((p) => p.aberto)).toEqual([true, false]);
  });

  it('prefixo de nome não é aninhamento (C:\\codigo e C:\\codigo2)', () => {
    const r = sanearProjetos(lista([projeto('a', { caminhos: ['C:\\codigo'] }), projeto('b', { cor: 'c2', caminhos: ['C:\\codigo2'] })]), []);
    expect(r.mudou).toBe(false);
  });

  it('projeto fechado por conflito libera a cor: a nula seguinte pode recebê-la', () => {
    const r = sanearProjetos(lista([projeto('a', { cor: 'c1' }), projeto('b', { cor: 'c2', caminhos: ['C:\\codigo\\a\\dentro'] }), projeto('c', { cor: null })]), []);
    expect(r.projetos.projetos.map((p) => [p.aberto, p.cor])).toEqual([
      [true, 'c1'],
      [false, 'c2'],
      [true, 'c2'],
    ]);
  });
});

describe('sanearProjetos: nome (D-109)', () => {
  it('nome de 1 MB → 40 grafemas', () => {
    const r = sanearProjetos(lista([projeto('a', { nome: 'N'.repeat(1024 * 1024) })]), []);
    expect(r.projetos.projetos[0]?.nomeExibicao).toBe('N'.repeat(LIMITE_DO_NOME));
    expect(r.descartados).toEqual(['projetos[0].nomeExibicao']);
    expect(r.mudou).toBe(true);
  });

  it.each(['', '   ', '\u200b\u200b', '\u202e\u0007'])('nome invisível %j → nome da pasta', (nome) => {
    const r = sanearProjetos(lista([projeto('a', { nome, caminhos: ['C:\\codigo\\Minha Loja'] })]), []);
    expect(r.projetos.projetos[0]?.nomeExibicao).toBe('Minha Loja');
    expect(r.descartados).toEqual(['projetos[0].nomeExibicao']);
    expect(r.mudou).toBe(true);
  });

  it('projeto fechado também tem o nome saneado (o nome guardado volta ao reabrir, D-064)', () => {
    const r = sanearProjetos(lista([projeto('a', { aberto: false, nome: '\u202eabc' })]), []);
    expect(r.projetos.projetos[0]?.nomeExibicao).toBe('abc');
  });

  it('projeto sem pasta e sem nome visível vira "Projeto"', () => {
    const r = sanearProjetos(lista([{ ...projeto('a', { aberto: false, nome: '' }), pastas: [] }]), []);
    expect(r.projetos.projetos[0]?.nomeExibicao).toBe('Projeto');
  });
});

describe('sanearProjetos: projeto ativo', () => {
  it('ativo fechado → null', () => {
    const r = sanearProjetos(lista([projeto('a', { aberto: false }), projeto('b', { cor: 'c2' })], 'a'), []);
    expect(r.projetos.projetoAtivoId).toBeNull();
    expect(r.descartados).toEqual(['projetoAtivoId']);
    expect(r.mudou).toBe(true);
  });

  it('ativo inexistente → null', () => {
    const r = sanearProjetos(lista([projeto('a')], 'zz'), []);
    expect(r.projetos.projetoAtivoId).toBeNull();
    expect(r.descartados).toEqual(['projetoAtivoId']);
    expect(r.mudou).toBe(true);
  });

  it('ativo fechado pelo saneamento (pasta repetida) → null', () => {
    const r = sanearProjetos(lista([projeto('a'), projeto('b', { cor: 'c2', caminhos: ['C:\\codigo\\a'] })], 'b'), []);
    expect(r.projetos.projetoAtivoId).toBeNull();
    expect(r.descartados).toEqual(['projetos[1].aberto', 'projetoAtivoId']);
  });

  it('ativo aberto fica', () => {
    const r = sanearProjetos(lista([projeto('a')], 'a'), []);
    expect(r.projetos.projetoAtivoId).toBe('a');
    expect(r.mudou).toBe(false);
  });
});

describe('sanearProjetos: descartados', () => {
  it('não repete um caminho que o armazém já acusou', () => {
    const r = sanearProjetos(lista([projeto('a', { cor: null })]), ['projetos[0].cor']);
    expect(r.descartados).toEqual(['projetos[0].cor']);
    expect(r.mudou).toBe(true);
  });

  it('aplicar de novo sobre o resultado não muda mais nada (idempotente)', () => {
    const primeiro = sanearProjetos(
      lista([projeto('a', { cor: null, nome: '' }), projeto('a'), projeto('b', { cor: null, caminhos: ['C:\\codigo\\a\\b'] }), { ...projeto('c'), pastas: [] }], 'b'),
      [],
    );
    const segundo = sanearProjetos(primeiro.projetos, []);
    expect(segundo).toEqual({ projetos: primeiro.projetos, descartados: [], mudou: false });
  });
});

describe('sanearProjetos: workspaces (R-17.20)', () => {
  it('R-01.6: a cor do projeto é a menor livre entre os do mesmo workspace', () => {
    const r = sanearProjetos(
      lista(
        [
          projeto('a', { cor: 'c1' }),
          projeto('b', { cor: null }),
          projeto('c', { cor: 'c1', workspaceId: 'w2' }),
          projeto('x', { cor: 'c2', workspaceId: 'w2', aberto: false }),
          projeto('d', { cor: null, workspaceId: 'w2' }),
        ],
        null,
        { workspaces: [workspace('w1'), workspace('w2', { cor: 'c2' })] },
      ),
      [],
    );
    // Em w2 a cor do fechado não conta: d fica com c2, como b em w1 (c1 é a única em uso em cada um).
    expect(r.projetos.projetos.map((p) => [p.id, p.cor])).toEqual([
      ['a', 'c1'],
      ['b', 'c2'],
      ['c', 'c1'],
      ['x', 'c2'],
      ['d', 'c2'],
    ]);
    expect(r.descartados).toEqual(['projetos[1].cor', 'projetos[4].cor']);
  });

  it('projeto aberto em workspace fechado reabre o workspace', () => {
    const r = sanearProjetos(
      lista([projeto('a'), projeto('b', { workspaceId: 'w2', cor: 'c2' }), projeto('c', { workspaceId: 'w3', aberto: false })], 'a', {
        workspaces: [workspace('w1'), workspace('w2', { aberto: false, cor: 'c2' }), workspace('w3', { aberto: false, cor: 'c3' })],
      }),
      [],
    );
    expect(r.projetos.workspaces.map((w) => [w.id, w.aberto])).toEqual([
      ['w1', true],
      ['w2', true],
      ['w3', false],
    ]);
    expect(r.projetos.projetos.map((p) => p.workspaceId)).toEqual(['w1', 'w2', 'w3']);
    expect(r.descartados).toEqual(['workspaces[1].aberto']);
    expect(r.mudou).toBe(true);
  });

  it('projeto aberto sem workspace e nenhum workspace aberto: cria "Geral" com o tema do ativo e o põe nele', () => {
    const r = sanearProjetos(
      lista([projeto('a', { workspaceId: null }), projeto('b', { workspaceId: 'some', cor: 'c2' })], 'b', {
        workspaceAtivoId: null,
        workspaces: [workspace('geral', { aberto: false, cor: 'c4' })],
      }),
      [],
    );
    expect(r.projetos.workspaces.map((w) => [w.id, w.nome, w.aberto, w.cor])).toEqual([
      ['geral', 'W geral', false, 'c4'],
      ['geral-2', 'Geral', true, 'c1'],
    ]);
    expect(r.projetos.projetos.map((p) => p.workspaceId)).toEqual(['geral-2', 'geral-2']);
    expect(r.projetos.workspaceAtivoId).toBe('geral-2');
    expect(r.descartados).toEqual(['projetos[0].workspaceId', 'projetos[1].workspaceId', 'workspaceAtivoId']);
    expect(sanearProjetos(r.projetos, [])).toEqual({ projetos: r.projetos, descartados: [], mudou: false });
  });

  it('id de workspace repetido: fica o primeiro', () => {
    const r = sanearProjetos(lista([projeto('a')], 'a', { workspaces: [workspace('w1'), workspace('w1', { nome: 'outro' })] }), []);
    expect(r.projetos.workspaces.map((w) => w.nome)).toEqual(['W w1']);
    expect(r.descartados).toEqual(['workspaces[1]']);
  });

  it('nome de workspace invisível vira o nome da pasta-raiz; sem pasta-raiz, "Workspace"', () => {
    const r = sanearProjetos(lista([], null, { workspaces: [workspace('w1', { nome: '\u202e', pastaRaiz: 'C:\\codigo\\Trabalho' }), workspace('w2', { nome: '', cor: 'c2' })] }), []);
    expect(r.projetos.workspaces.map((w) => w.nome)).toEqual(['Trabalho', 'Workspace']);
    expect(r.descartados).toEqual(['workspaces[0].nome', 'workspaces[1].nome']);
  });

  it('CA-17.21: cada campo hostil volta pela regra sem perder os outros', async () => {
    const pasta = pastaTemporaria('mimic-carga-hostil-');
    try {
      const arquivo = join(pasta, 'projetos.json');
      const p = (id: string, workspaceId: string, cor: string, aberto = true) => ({ ...projeto(id, { cor: cor as Projeto['cor'], aberto }), workspaceId });
      const hostil = {
        versaoEsquema: 5,
        projetoAtivoId: 'p3',
        workspaceAtivoId: 'inexistente',
        workspacesGuardados: [],
        avisoDeWorkspacesPendente: false,
        workspaces: [
          { ...workspace('w1', { nome: 'Trabalho', cor: 'c3', perfil: 'savant', pastaRaiz: 'C:\\codigo\\trab', ultimoProjetoAtivoId: 'p3' }), icone: 'nao-existe', tema: 'neon', extraDoWorkspace: 'fica' },
          { ...workspace('w2', { nome: 'Casa', tema: 'free', ultimoProjetoAtivoId: 'p3' }), icone: 'react', cor: 'rosa;url(x)' },
        ],
        projetos: [p('p1', 'w1', 'c1'), p('p2', 'fantasma', 'c2'), p('p3', 'w2', 'c1'), p('p4', 'fantasma', 'c5', false)],
      };
      writeFileSync(arquivo, JSON.stringify(hostil));
      const armazem = new Armazem<Projetos>(arquivo, EsquemaProjetos, ProjetosPadrao, VERSAO_PROJETOS, MIGRACOES_PROJETOS, { esperar: () => Promise.resolve(), sanear: saneamentoNaLeitura });
      const r = await armazem.ler();
      expect(r.aviso).toBeUndefined();
      expect([...r.descartados].sort()).toEqual(
        ['projetos[1].workspaceId', 'workspaceAtivoId', 'workspaces[0].icone', 'workspaces[0].tema', 'workspaces[0].ultimoProjetoAtivoId', 'workspaces[1].cor'].sort(),
      );
      expect(r.valor.workspaces).toEqual([
        { ...workspace('w1', { nome: 'Trabalho', cor: 'c3', perfil: 'savant', pastaRaiz: 'C:\\codigo\\trab', ultimoProjetoAtivoId: null }), extraDoWorkspace: 'fica' },
        workspace('w2', { nome: 'Casa', icone: 'react', tema: 'free', cor: 'c1', ultimoProjetoAtivoId: 'p3' }),
      ]);
      expect(r.valor.projetos.map((x) => [x.id, x.workspaceId, x.cor, x.aberto])).toEqual([
        ['p1', 'w1', 'c1', true],
        ['p2', 'w1', 'c2', true],
        ['p3', 'w2', 'c1', true],
        ['p4', 'fantasma', 'c5', false],
      ]);
      expect(r.valor.projetoAtivoId).toBe('p3');
      expect(r.valor.workspaceAtivoId).toBe('w2');
      // Sem projeto ativo, o workspace ativo inválido vira o primeiro aberto.
      const semAtivo = sanearProjetos({ ...r.valor, projetoAtivoId: null, workspaceAtivoId: 'zz' }, []);
      expect(semAtivo.projetos.workspaceAtivoId).toBe('w1');
      expect(semAtivo.descartados).toEqual(['workspaceAtivoId']);
      // O gravado já sai saneado.
      expect(EsquemaProjetos.parse(JSON.parse(readFileSync(arquivo, 'utf8')))).toEqual(r.valor);
    } finally {
      rmSync(pasta, { recursive: true, force: true });
    }
  });
});

describe('carga saneada no armazém de projetos.json', () => {
  it('formato 1 hostil (cor com estilo, nome de 1 MB, pasta C:\\): migra, saneia e grava limpo no arquivo e no .bak; a cópia .v1 guarda o original', async () => {
    const pasta = pastaTemporaria('mimic-carga-');
    try {
      const arquivo = join(pasta, 'projetos.json');
      const original = JSON.stringify({
        versaoEsquema: 1,
        projetoAtivoId: 'p1',
        projetos: [
          { id: 'p1', nomeExibicao: 'N'.repeat(1024 * 1024), cor: 'red;background:url(x)', pastas: [{ id: 'f1', caminho: 'C:\\Users\\x\\codigo' }], config: {} },
          { id: 'p2', nomeExibicao: 'Raiz', cor: 'c2', pastas: [{ id: 'f9', caminho: 'C:\\' }, { id: 'f10', caminho: 'C:\\Users\\x\\ok' }], config: {} },
        ],
      });
      writeFileSync(arquivo, original);
      const armazem = new Armazem<Projetos>(arquivo, EsquemaProjetos, ProjetosPadrao, VERSAO_PROJETOS, MIGRACOES_PROJETOS, {
        esperar: () => Promise.resolve(),
        sanear: saneamentoNaLeitura,
      });
      const r = await armazem.ler();
      expect(r.descartados).toEqual(['projetos[0].cor', 'projetos[1].pastas[0]', 'projetos[0].nomeExibicao']);
      expect(r.valor.projetos.map((p) => [p.id, p.nomeExibicao, p.cor, p.aberto])).toEqual([
        ['p1', 'N'.repeat(LIMITE_DO_NOME), 'c1', true],
        ['p2', 'Raiz', 'c2', true],
      ]);
      for (const nome of ['projetos.json', 'projetos.json.bak']) {
        const gravado = readFileSync(join(pasta, nome), 'utf8');
        expect(gravado.length, nome).toBeLessThan(10_000);
        expect(gravado, nome).not.toContain('red;background');
        expect(EsquemaProjetos.parse(JSON.parse(gravado))).toEqual(r.valor);
      }
      expect(readFileSync(join(pasta, 'projetos.v1.json'), 'utf8')).toBe(original);
      expect(readdirSync(pasta).sort()).toEqual(['projetos.json', 'projetos.json.bak', 'projetos.v1.json']);
    } finally {
      rmSync(pasta, { recursive: true, force: true });
    }
  });
});

describe('sanearProjetos: projeto ativo e workspace ativo (CA-17.18)', () => {
  it('projeto ativo fora do workspace ativo → o workspace ativo passa a ser o do projeto ativo', () => {
    const r = sanearProjetos(
      lista([projeto('a', { workspaceId: 'w1' }), projeto('b', { workspaceId: 'w2', cor: 'c1' })], 'b', { workspaces: [workspace('w1'), workspace('w2', { cor: 'c2' })] }),
      [],
    );
    expect(r.projetos.workspaceAtivoId).toBe('w2');
    expect(r.projetos.projetoAtivoId).toBe('b');
    expect(r.descartados).toEqual(['workspaceAtivoId']);
    expect(r.mudou).toBe(true);
  });
});
