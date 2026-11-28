import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pastaTemporaria } from '../../../testes/apoio/temporaria';
import { LIMITE_DO_NOME } from '../../compartilhado/projetos/regras';
import { abrirDadosDoMimic } from './dados-do-mimic';

// `pasta-dados.ts` importa o `app` do Electron, que não existe no unitário; aqui só se usa `pastaDosArquivosDoProduto`.
vi.mock('electron', () => ({ app: {} }));

let pastaDados: string;
beforeEach(() => {
  pastaDados = pastaTemporaria('mimic-dados-do-mimic-');
  mkdirSync(join(pastaDados, 'dados'));
});
afterEach(() => rmSync(pastaDados, { recursive: true, force: true }));

const ouvintes = { aoAvisar: () => undefined, aoFalharGravacao: () => undefined };
const interfacePadrao = { visao: 'editor', arvore: { editor: true, terminal: false, dividir: false }, divisoria: null, larguraDaArvore: null, painelAberto: false, larguraDoPainel: null };

describe('abrirDadosDoMimic', () => {
  it('projetos.json sujo em disco: devolve os dados saneados e os descartados, e o arquivo é regravado saneado', async () => {
    const arquivo = join(pastaDados, 'dados', 'projetos.json');
    writeFileSync(
      arquivo,
      JSON.stringify({
        versaoEsquema: 4,
        projetoAtivoId: 'b',
        projetos: [
          { id: 'a', nomeExibicao: 'N'.repeat(1024 * 1024), cor: null, aberto: true, interface: interfacePadrao, pastas: [{ id: 'fa', caminho: 'C:\\codigo\\a', ultimaChave: null }], config: {} },
          { id: 'b', nomeExibicao: 'B', cor: 'c1', aberto: true, interface: interfacePadrao, pastas: [{ id: 'fb', caminho: 'C:\\codigo\\a\\b', ultimaChave: null }], config: {} },
        ],
      }),
    );
    const dados = await abrirDadosDoMimic(pastaDados, ouvintes);
    const esperado = [
      // b fecha por estar dentro de a antes da regra da cor, então c1 fica livre para a.
      ['a', 'N'.repeat(LIMITE_DO_NOME), 'c1', true],
      ['b', 'B', 'c1', false],
    ];
    expect(dados.inicial.projetos.projetos.map((p) => [p.id, p.nomeExibicao, p.cor, p.aberto])).toEqual(esperado);
    expect(dados.inicial.projetos.projetoAtivoId).toBeNull();
    expect(dados.descartados.projetos.sort()).toEqual(['projetoAtivoId', 'projetos[0].cor', 'projetos[0].nomeExibicao', 'projetos[1].aberto', 'workspaces[0].ultimoProjetoAtivoId'].sort());
    expect(dados.descartados.configuracoes).toEqual([]);
    expect(dados.descartados.janela).toEqual([]);
    const gravado = JSON.parse(readFileSync(arquivo, 'utf8')) as { projetoAtivoId: unknown; projetos: { id: string; nomeExibicao: string; cor: string; aberto: boolean }[] };
    expect(gravado.projetos.map((p) => [p.id, p.nomeExibicao, p.cor, p.aberto])).toEqual(esperado);
    expect(gravado.projetoAtivoId).toBeNull();
    await dados.descarregar();
  });

  it('devolve a leitura de cada arquivo (aviso, motivo e descartados) para os avisos da partida', async () => {
    const pasta = join(pastaDados, 'dados');
    writeFileSync(join(pasta, 'projetos.json'), '{ "versaoEsquema": 2, "projetos": [ {');
    writeFileSync(join(pasta, 'configuracoes.json'), JSON.stringify({ versaoEsquema: 99 }));
    writeFileSync(join(pasta, 'janela.json'), JSON.stringify({ versaoEsquema: 1, x: 99999, y: 10, largura: 1000, altura: 700, maximizada: false, paineis: {} }));
    const avisados: unknown[][] = [];
    const dados = await abrirDadosDoMimic(pastaDados, { ...ouvintes, aoAvisar: (...args) => avisados.push(args) });
    expect(avisados).toEqual([
      ['projetos', 'reiniciado', undefined],
      ['configuracoes', 'versao-mais-nova', undefined],
    ]);
    expect(dados.leituras).toEqual({
      projetos: { aviso: 'reiniciado', descartados: [] },
      configuracoes: { aviso: 'versao-mais-nova', descartados: [] },
      janela: { descartados: ['x'] },
    });
    await dados.descarregar();
  });

  it('avisa cada gravação boa com o nome do arquivo (aoGravar)', async () => {
    const gravados: string[] = [];
    const dados = await abrirDadosDoMimic(pastaDados, { ...ouvintes, aoGravar: (arquivo) => gravados.push(arquivo) });
    dados.janela.alterar((j) => ({ ...j, x: 10, y: 10 }));
    await dados.descarregar();
    expect(gravados).toEqual(['janela']);
  });

  it('temPendente() reflete qualquer um dos três armazéns (D-140 (b), C2)', async () => {
    const dados = await abrirDadosDoMimic(pastaDados, ouvintes);
    expect(dados.temPendente()).toBe(false);
    dados.projetos.alterar((p) => p);
    expect(dados.temPendente()).toBe(true);
    await dados.descarregar();
    expect(dados.temPendente()).toBe(false);
    dados.configuracoes.alterar((c) => c);
    expect(dados.temPendente()).toBe(true);
    await dados.descarregar();
    dados.janela.alterar((j) => ({ ...j, x: 20 }));
    expect(dados.temPendente()).toBe(true);
    await dados.descarregar();
    expect(dados.temPendente()).toBe(false);
  });

  describe('terminais.json (F-19)', () => {
    const uuid = '0b0c0d0e-1111-4222-8333-444455556666';
    const projetoNaLista = { id: 'a', nomeExibicao: 'A', cor: 'c1', aberto: true, interface: interfacePadrao, pastas: [{ id: 'fa', caminho: 'C:\\codigo\\a', ultimaChave: null }], config: {} };
    const abas = (...numeros: number[]) => ({ abaAtiva: numeros[0] ?? null, abas: numeros.map((numero) => ({ numero, sessaoClaude: uuid, rodando: false })) });

    it('CA-19.7: projeto que não está em projetos.json sai e o arquivo é regravado sem ele', async () => {
      writeFileSync(join(pastaDados, 'dados', 'projetos.json'), JSON.stringify({ versaoEsquema: 4, projetoAtivoId: null, projetos: [projetoNaLista] }));
      const arquivo = join(pastaDados, 'dados', 'terminais.json');
      writeFileSync(arquivo, JSON.stringify({ versaoEsquema: 1, projetos: { a: abas(1, 2), 'fantasma': abas(1) } }));
      const dados = await abrirDadosDoMimic(pastaDados, ouvintes);
      expect(Object.keys(dados.inicial.terminais.projetos)).toEqual(['a']);
      expect(Object.keys((JSON.parse(readFileSync(arquivo, 'utf8')) as { projetos: object }).projetos)).toEqual(['a']);
      await dados.descarregar();
    });

    it('CA-19.12: versão mais nova avisa, não é apagada e a cópia de versão anterior não vira a lista restaurada', async () => {
      writeFileSync(join(pastaDados, 'dados', 'projetos.json'), JSON.stringify({ versaoEsquema: 4, projetoAtivoId: null, projetos: [projetoNaLista] }));
      const arquivo = join(pastaDados, 'dados', 'terminais.json');
      const novo = JSON.stringify({ versaoEsquema: 9, projetos: { a: abas(1) } });
      writeFileSync(arquivo, novo);
      writeFileSync(join(pastaDados, 'dados', 'terminais.v1.json'), JSON.stringify({ versaoEsquema: 1, projetos: { a: abas(7) } }));
      const dados = await abrirDadosDoMimic(pastaDados, ouvintes);
      expect(dados.avisoDosTerminais).toBe('versao-mais-nova');
      dados.terminais.alterar((t) => ({ ...t, projetos: {} }));
      await dados.descarregar();
      expect(readFileSync(arquivo, 'utf8')).toBe(novo);
    });

    it('temPendente() e descarregar() incluem terminais.json', async () => {
      const dados = await abrirDadosDoMimic(pastaDados, ouvintes);
      dados.terminais.alterar((t) => ({ ...t, projetos: { a: abas(1) } }));
      expect(dados.temPendente()).toBe(true);
      await dados.descarregar();
      expect(dados.temPendente()).toBe(false);
      expect(readFileSync(join(pastaDados, 'dados', 'terminais.json'), 'utf8')).toContain('"numero": 1');
    });
  });
});
