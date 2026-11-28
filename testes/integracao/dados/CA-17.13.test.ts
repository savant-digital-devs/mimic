import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Armazem } from '../../../src/principal/dados/armazem';
import { saneamentoNaLeitura } from '../../../src/principal/dados/carga-de-projetos';
import { EsquemaProjetos, ProjetosPadrao, type Projetos } from '../../../src/principal/dados/esquemas';
import { MIGRACOES_PROJETOS, VERSAO_PROJETOS } from '../../../src/principal/dados/migracoes';
import { pastaTemporaria } from '../../apoio/temporaria';

// CA-17.13 (R-17.19), pelo Armazem de verdade num disco temporário: a migração para o formato 5 a partir de cada formato
// anterior, a recuperação do formato 4 truncado pelo `.bak` e a volta para a versão anterior (um Armazem na versão 4) sobre
// os dados no formato 5. As partes da primeira abertura com a interface (aviso único, perfil) são do e2e da tarefa 14.

const imediato = () => Promise.resolve();
let pasta: string;
let arquivo: string;
beforeEach(() => {
  pasta = pastaTemporaria('mimic-ca-17-13-');
  arquivo = join(pasta, 'projetos.json');
});
afterEach(() => rmSync(pasta, { recursive: true, force: true }));

const atual = () => new Armazem<Projetos>(arquivo, EsquemaProjetos, ProjetosPadrao, VERSAO_PROJETOS, MIGRACOES_PROJETOS, { esperar: imediato, sanear: saneamentoNaLeitura });
/** A versão anterior do Mimic: lê até o formato 4 e não conhece a migração 4 → 5. */
const MIGRACOES_ATE_4 = Object.fromEntries(Object.entries(MIGRACOES_PROJETOS).filter(([de]) => Number(de) < 4));
const anterior = () => new Armazem<Projetos>(arquivo, EsquemaProjetos, { ...ProjetosPadrao, versaoEsquema: 4 }, 4, MIGRACOES_ATE_4, { esperar: imediato, sanear: saneamentoNaLeitura });

const esvaziar = () => {
  rmSync(pasta, { recursive: true, force: true });
  mkdirSync(pasta);
};
const hash = (caminho: string) => createHash('sha256').update(readFileSync(caminho)).digest('hex');
const fotografia = () => Object.fromEntries(readdirSync(pasta).sort().map((nome) => [nome, hash(join(pasta, nome))]));

const pastaDe = (id: string) => [{ id: `${id}-f`, caminho: `C:\\codigo\\${id}` }];
/** Três projetos abertos e um fechado, o segundo ativo, em cada formato (como cada versão do Mimic gravava). */
const FORMATOS: Record<1 | 2 | 3 | 4, object> = {
  1: { versaoEsquema: 1, projetoAtivoId: 'b', projetos: ['a', 'b', 'c'].map((id, i) => ({ id, nomeExibicao: id.toUpperCase(), cor: `c${i + 1}`, pastas: pastaDe(id), config: {} })) },
  2: {
    versaoEsquema: 2,
    projetoAtivoId: 'b',
    projetos: ['a', 'b', 'c', 'f'].map((id, i) => ({
      id,
      nomeExibicao: id.toUpperCase(),
      cor: `c${i + 1}`,
      aberto: id !== 'f',
      interface: { visao: 'editor', arvore: { editor: true, terminal: false, dividir: false }, divisoria: null },
      pastas: pastaDe(id).map((p) => ({ ...p, ultimaChave: null })),
      config: {},
    })),
  },
  3: {
    versaoEsquema: 3,
    projetoAtivoId: 'b',
    projetos: ['a', 'b', 'c', 'f'].map((id, i) => ({
      id,
      nomeExibicao: id.toUpperCase(),
      cor: `c${i + 1}`,
      aberto: id !== 'f',
      interface: { visao: 'editor', arvore: { editor: true, terminal: false, dividir: false }, divisoria: null, larguraDaArvore: 300 },
      pastas: pastaDe(id).map((p) => ({ ...p, ultimaChave: null })),
      config: {},
    })),
  },
  4: {
    versaoEsquema: 4,
    projetoAtivoId: 'b',
    projetos: ['a', 'b', 'c', 'f'].map((id, i) => ({
      id,
      nomeExibicao: id.toUpperCase(),
      cor: `c${i + 1}`,
      aberto: id !== 'f',
      interface: { visao: 'editor', arvore: { editor: true, terminal: false, dividir: false }, divisoria: null, larguraDaArvore: null, painelAberto: false, larguraDoPainel: null, ...(id === 'b' ? { tema: 'free' } : {}) },
      task: { modelo: 'tipo-identificador', vinculos: {} },
      pastas: pastaDe(id).map((p) => ({ ...p, ultimaChave: null })),
      config: {},
    })),
  },
};

function conferirMigrado(valor: Projetos, temaDoAtivo: string): void {
  expect(valor.versaoEsquema).toBe(5);
  expect(valor.projetoAtivoId).toBe('b');
  expect(valor.workspaceAtivoId).toBe('geral');
  expect(valor.avisoDeWorkspacesPendente).toBe(true);
  expect(valor.workspaces).toEqual([{ id: 'geral', nome: 'Geral', icone: 'pasta', cor: 'c1', tema: temaDoAtivo, perfil: null, aberto: true, pastaRaiz: null, ultimoProjetoAtivoId: 'b' }]);
  const abertos = valor.projetos.filter((p) => p.aberto);
  expect(abertos.map((p) => [p.id, p.nomeExibicao, p.cor, p.workspaceId])).toEqual([
    ['a', 'A', 'c1', 'geral'],
    ['b', 'B', 'c2', 'geral'],
    ['c', 'C', 'c3', 'geral'],
  ]);
  for (const fechado of valor.projetos.filter((p) => !p.aberto)) expect(fechado.workspaceId).toBeNull();
}

describe('CA-17.13', () => {
  it('CA-17.13: migra dos formatos 1, 2 e 3; formato 4 truncado migra do .bak; projetos.v4.json fica', async () => {
    for (const formato of [1, 2, 3] as const) {
      esvaziar();
      const original = `${JSON.stringify(FORMATOS[formato], null, 2)}\n`;
      writeFileSync(arquivo, original);
      const r = await atual().ler();
      expect(r.aviso, `formato ${formato}`).toBeUndefined();
      expect(r.descartados, `formato ${formato}`).toEqual([]);
      conferirMigrado(r.valor, 'padrao');
      expect(EsquemaProjetos.parse(JSON.parse(readFileSync(arquivo, 'utf8')))).toEqual(r.valor);
      expect(readFileSync(join(pasta, `projetos.v${formato}.json`), 'utf8')).toBe(original);
    }

    // Formato 4 com o arquivo truncado e o .bak íntegro: recupera do .bak, migra e guarda o .bak original como projetos.v4.json.
    esvaziar();
    const bak = `${JSON.stringify(FORMATOS[4], null, 2)}\n`;
    writeFileSync(arquivo, bak.slice(0, Math.floor(bak.length / 2)));
    writeFileSync(`${arquivo}.bak`, bak);
    const r = await atual().ler();
    expect(r.aviso).toBe('recuperado');
    conferirMigrado(r.valor, 'free');
    // O tema do projeto fica no disco para a volta de versão.
    expect(r.valor.projetos.find((p) => p.id === 'b')?.interface.tema).toBe('free');
    expect(readFileSync(join(pasta, 'projetos.v4.json'), 'utf8')).toBe(bak);
    for (const nome of ['projetos.json', 'projetos.json.bak']) expect(EsquemaProjetos.parse(JSON.parse(readFileSync(join(pasta, nome), 'utf8'))), nome).toEqual(r.valor);
  });

  it('CA-17.13: um Armazem na versão 4 sobre dados no formato 5 fica bloqueado, lê projetos.v4.json e não grava', async () => {
    const original = `${JSON.stringify(FORMATOS[4], null, 2)}\n`;
    writeFileSync(arquivo, original);
    const nova = atual();
    await nova.ler();
    nova.alterar((v) => ({ ...v, projetos: v.projetos.map((p) => (p.id === 'a' ? { ...p, nomeExibicao: 'Depois da migração' } : p)) }));
    await nova.descarregar();
    const antes = fotografia();
    expect(Object.keys(antes)).toEqual(['projetos.json', 'projetos.json.bak', 'projetos.v4.json']);

    const velha = anterior();
    const r = await velha.ler();
    expect(r.aviso).toBe('versao-mais-nova');
    // A lista do dia da migração, sem o que a versão nova mudou depois.
    expect(r.valor.versaoEsquema).toBe(4);
    expect(r.valor.projetoAtivoId).toBe('b');
    expect(r.valor.projetos.map((p) => [p.id, p.nomeExibicao, p.aberto])).toEqual([
      ['a', 'A', true],
      ['b', 'B', true],
      ['c', 'C', true],
      ['f', 'F', false],
    ]);
    velha.alterar((v) => ({ ...v, projetoAtivoId: 'a' }));
    await velha.descarregar();
    expect(fotografia()).toEqual(antes);

    // De volta à versão nova: vale o formato 5, com o que ela tinha gravado.
    const outraVez = await atual().ler();
    expect(outraVez.aviso).toBeUndefined();
    expect(outraVez.valor.projetos.find((p) => p.id === 'a')?.nomeExibicao).toBe('Depois da migração');
    expect(outraVez.valor.workspaceAtivoId).toBe('geral');
  });
});
