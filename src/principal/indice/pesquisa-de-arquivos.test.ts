import { describe, expect, it } from 'vitest';
import { falha, ok } from '../../compartilhado/erros';
import { prepararCandidato } from '../../compartilhado/indice/casar';
import type { ArquivoComOcorrencias } from '../../compartilhado/pesquisa/contrato';
import type { ResultadoDaPesquisaNoTexto } from '../arquivos/pesquisa-no-texto';
import type { ListaDoIndice } from './indice-de-arquivos';
import { criarPesquisaDeArquivos } from './pesquisa-de-arquivos';

const lista = (parcial: Partial<ListaDoIndice> = {}): ListaDoIndice => ({
  estado: 'pronto',
  arquivos: ['zeta.ts', 'src\\alfa.ts', 'src\\pedidos\\servico.ts'].map(prepararCandidato),
  pastas: ['src', 'src\\pedidos'].map(prepararCandidato),
  limitado: false,
  ...parcial,
});

const achado = (relativo: string): ArquivoComOcorrencias => ({ relativo, total: 1, ocorrencias: [{ linha: 1, coluna: 0, trecho: 'alvo', inicio: 0, fim: 4 }] });

function montar(opcoes: { lista?: ListaDoIndice; texto?: ResultadoDaPesquisaNoTexto; raiz?: string | null } = {}) {
  const chamadas: Array<{ raiz: string; relativos: readonly string[]; casador: RegExp; continuar: () => boolean }> = [];
  const pesquisa = criarPesquisaDeArquivos({
    indice: { listar: (projetoId) => (projetoId === 'p1' ? ok(opcoes.lista ?? lista()) : falha('NAO_ENCONTRADO')) },
    raizDe: (projetoId) => (projetoId === 'p1' ? (opcoes.raiz === undefined ? 'C:\\raiz' : opcoes.raiz) : null),
    pesquisarNoTexto: (raiz, relativos, casador, outras) => {
      chamadas.push({ raiz, relativos, casador, continuar: outras?.continuar ?? (() => true) });
      return Promise.resolve(opcoes.texto ?? { arquivos: [], totalDeOcorrencias: 0, limitado: false });
    },
  });
  return { pesquisa, chamadas };
}

const entrada = { projetoId: 'p1', pastaId: 'pasta', consulta: 'alvo', maiusculas: false, palavraInteira: false };

describe('pesquisa global no principal (D-274)', () => {
  it('lista de arquivos ainda sendo montada: responde indexando e não lê arquivo nenhum', async () => {
    const { pesquisa, chamadas } = montar({ lista: lista({ estado: 'indexando', arquivos: [], pastas: [] }) });
    expect(await pesquisa.pesquisar(entrada)).toMatchObject({ ok: true, valor: { estado: 'indexando', texto: [], pastas: [], arquivos: [] } });
    expect(chamadas).toHaveLength(0);
  });

  it('projeto que não existe, ou sem raiz, volta não encontrado', async () => {
    const { pesquisa } = montar({ raiz: null });
    expect(await pesquisa.pesquisar({ ...entrada, projetoId: 'outro' })).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
    expect(await pesquisa.pesquisar(entrada)).toMatchObject({ ok: false, erro: { codigo: 'NAO_ENCONTRADO' } });
  });

  it('consulta vazia ou só de espaços não procura nada, nem nome nem texto', async () => {
    const { pesquisa, chamadas } = montar();
    for (const consulta of ['', '   ']) {
      expect(await pesquisa.pesquisar({ ...entrada, consulta })).toEqual({
        ok: true,
        valor: { estado: 'pronto', pastas: [], totalDePastas: 0, arquivos: [], totalDeArquivos: 0, texto: [], totalDeOcorrencias: 0, limitado: false },
      });
    }
    expect(chamadas).toHaveLength(0);
  });

  it('pasta e arquivo só entram se o próprio nome contém o texto (sem maiúsculas nem acento)', async () => {
    const { pesquisa } = montar({
      lista: lista({ estado: 'pronto', pastas: ['helpers', 'src\\Autenticação'].map(prepararCandidato), arquivos: ['src\\a\\u\\t\\h.ts', 'src\\authContext.ts'].map(prepararCandidato) }),
    });
    const resposta = await pesquisa.pesquisar({ ...entrada, consulta: 'autenticacao' });
    expect(resposta).toMatchObject({ ok: true, valor: { pastas: ['src\\Autenticação'], arquivos: [] } });
    const auth = await pesquisa.pesquisar({ ...entrada, consulta: 'auth' });
    expect(auth).toMatchObject({ ok: true, valor: { pastas: [], arquivos: ['src\\authContext.ts'] } });
  });

  it('acha pastas e arquivos pelo nome na lista do índice, com o total de cada um', async () => {
    const { pesquisa } = montar();
    const resposta = await pesquisa.pesquisar({ ...entrada, consulta: 'pedidos' });
    expect(resposta).toMatchObject({ ok: true, valor: { pastas: ['src\\pedidos'], totalDePastas: 1, arquivos: [], totalDeArquivos: 0 } });
  });

  it('procura o texto em todos os arquivos da lista, na raiz do projeto, com as opções da pessoa', async () => {
    const { pesquisa, chamadas } = montar();
    await pesquisa.pesquisar({ ...entrada, consulta: 'Alvo', maiusculas: true, palavraInteira: true });
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0]?.raiz).toBe('C:\\raiz');
    expect(chamadas[0]?.relativos).toEqual(['zeta.ts', 'src\\alfa.ts', 'src\\pedidos\\servico.ts']);
    expect(chamadas[0]?.casador.flags).toBe('gu');
    expect(chamadas[0]?.casador.test('um Alvo aqui')).toBe(true);
    expect(chamadas[0]?.casador.test('um alvo aqui')).toBe(false);
  });

  it('devolve o texto por ordem de caminho e soma o limite da lista ao limite da pesquisa', async () => {
    const { pesquisa } = montar({
      lista: lista({ limitado: true }),
      texto: { arquivos: [achado('zeta.ts'), achado('src\\alfa.ts')], totalDeOcorrencias: 2, limitado: false },
    });
    expect(await pesquisa.pesquisar(entrada)).toMatchObject({
      ok: true,
      valor: { texto: [expect.objectContaining({ relativo: 'src\\alfa.ts' }), expect.objectContaining({ relativo: 'zeta.ts' })], totalDeOcorrencias: 2, limitado: true },
    });
  });

  it('o limite da pesquisa no texto aparece na resposta', async () => {
    const { pesquisa } = montar({ texto: { arquivos: [achado('zeta.ts')], totalDeOcorrencias: 1, limitado: true } });
    expect(await pesquisa.pesquisar(entrada)).toMatchObject({ ok: true, valor: { limitado: true } });
  });

  it('uma pesquisa nova do mesmo projeto cancela a que ainda corre', async () => {
    const { pesquisa, chamadas } = montar();
    await pesquisa.pesquisar(entrada);
    await pesquisa.pesquisar(entrada);
    expect(chamadas[0]?.continuar()).toBe(false);
    expect(chamadas[1]?.continuar()).toBe(true);
  });
});
