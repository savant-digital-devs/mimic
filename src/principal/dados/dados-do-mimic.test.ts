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
const interfacePadrao = { visao: 'editor', arvore: { editor: true, terminal: false, dividir: false }, divisoria: null };

describe('abrirDadosDoMimic', () => {
  it('projetos.json sujo em disco: devolve os dados saneados e os descartados, e o arquivo é regravado saneado', async () => {
    const arquivo = join(pastaDados, 'dados', 'projetos.json');
    writeFileSync(
      arquivo,
      JSON.stringify({
        versaoEsquema: 2,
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
    expect(dados.descartados.projetos.sort()).toEqual(['projetoAtivoId', 'projetos[0].cor', 'projetos[0].nomeExibicao', 'projetos[1].aberto'].sort());
    expect(dados.descartados.configuracoes).toEqual([]);
    expect(dados.descartados.janela).toEqual([]);
    const gravado = JSON.parse(readFileSync(arquivo, 'utf8')) as { projetoAtivoId: unknown; projetos: { id: string; nomeExibicao: string; cor: string; aberto: boolean }[] };
    expect(gravado.projetos.map((p) => [p.id, p.nomeExibicao, p.cor, p.aberto])).toEqual(esperado);
    expect(gravado.projetoAtivoId).toBeNull();
    await dados.descarregar();
  });
});
