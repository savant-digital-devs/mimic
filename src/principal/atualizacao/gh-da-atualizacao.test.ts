import { describe, expect, it } from 'vitest';
import type { ContextoDoGh, ExecutorDoGh, RespostaDoGh } from '../github/executor-do-gh';
import { criarGhDaAtualizacao, traduzirResposta } from './gh-da-atualizacao';

const saiu = (codigo: number, saida = '', erro = ''): RespostaDoGh => ({ tipo: 'saiu', codigo, saida, erro });
const NAO_ACHOU = saiu(1, '', 'gh: Not Found (HTTP 404)');
const SEM_LOGIN = saiu(4, '', 'To get started with GitHub CLI, please run:  gh auth login');
const LANCAMENTO = { etiqueta: 'v0.18.0-alpha.3', versao: '0.18.0-alpha.3', publicadoEm: 0, arquivo: 'Mimic-0.1.0-8c266b3-windows-x64.zip', tamanho: 1, sha256: 'a'.repeat(64), commit: '8c266b3' };

/** `respostas`: o que cada pasta do `gh` responde (`padrao` é a pasta padrão). */
function montar(respostas: Record<string, RespostaDoGh>, pastas: Array<string | null> = [null, 'C:\\Users\\eu\\.gh-savant', 'C:\\Users\\eu\\.gh-outra']) {
  const chamadas: Array<{ operacao: string } & ContextoDoGh> = [];
  const executar: ExecutorDoGh = (_gh, pedido, contexto) => {
    chamadas.push({ operacao: pedido.operacao, ...contexto });
    return Promise.resolve(respostas[contexto.pasta ?? 'padrao'] ?? NAO_ACHOU);
  };
  const gh = criarGhDaAtualizacao({ executar, localizarGh: () => Promise.resolve('C:\\gh\\gh.exe'), pastasDosPerfis: () => pastas, pastaDeDownload: 'C:\\dados\\atualizacao', prepararPasta: () => Promise.resolve() });
  return { gh, chamadas };
}

describe('gh da atualização por pasta de perfil (F-17)', () => {
  it('CA-17.24: a atualização acha a versão pela pasta de um perfil', async () => {
    const t = montar({ padrao: NAO_ACHOU, 'C:\\Users\\eu\\.gh-savant': saiu(0, '[]') });
    expect(await t.gh.lancamentos()).toEqual({ tipo: 'ok', texto: '[]' });
    expect(t.chamadas).toEqual([
      { operacao: 'lancamentos-do-mimic', pasta: null, fila: 'fundo' },
      { operacao: 'lancamentos-do-mimic', pasta: 'C:\\Users\\eu\\.gh-savant', fila: 'fundo' },
    ]);
    // Lembra a pasta que funcionou: a próxima verificação e o download vão direto a ela.
    t.chamadas.length = 0;
    await t.gh.lancamentos();
    await t.gh.baixar(LANCAMENTO);
    expect(t.chamadas).toEqual([
      { operacao: 'lancamentos-do-mimic', pasta: 'C:\\Users\\eu\\.gh-savant', fila: 'fundo' },
      { operacao: 'baixar-do-mimic', pasta: 'C:\\Users\\eu\\.gh-savant', fila: 'download' },
    ]);
  });

  it('a pasta padrão sem login não impede achar a versão noutra pasta', async () => {
    const t = montar({ padrao: SEM_LOGIN, 'C:\\Users\\eu\\.gh-outra': saiu(0, '[]') });
    expect(await t.gh.lancamentos()).toEqual({ tipo: 'ok', texto: '[]' });
    expect(t.chamadas.map((c) => c.pasta)).toEqual([null, 'C:\\Users\\eu\\.gh-savant', 'C:\\Users\\eu\\.gh-outra']);
  });

  it('nenhuma pasta enxerga: sem-acesso (não é falha); só sem login: sem-login', async () => {
    expect(await montar({}).gh.lancamentos()).toEqual({ tipo: 'sem-acesso' });
    expect(await montar({ padrao: SEM_LOGIN }, [null]).gh.lancamentos()).toEqual({ tipo: 'sem-login' });
    expect(traduzirResposta(NAO_ACHOU)).toEqual({ tipo: 'sem-acesso' });
  });

  it('a pasta lembrada que sumiu dos perfis não é mais usada', async () => {
    let pastas: Array<string | null> = [null, 'C:\\Users\\eu\\.gh-savant'];
    const chamadas: Array<string | null> = [];
    const executar: ExecutorDoGh = (_gh, _pedido, contexto) => {
      chamadas.push(contexto.pasta);
      return Promise.resolve(contexto.pasta === 'C:\\Users\\eu\\.gh-savant' ? saiu(0, '[]') : NAO_ACHOU);
    };
    const gh = criarGhDaAtualizacao({ executar, localizarGh: () => Promise.resolve('C:\\gh\\gh.exe'), pastasDosPerfis: () => pastas, pastaDeDownload: 'C:\\dados\\atualizacao', prepararPasta: () => Promise.resolve() });
    await gh.lancamentos();
    pastas = [null];
    chamadas.length = 0;
    expect(await gh.lancamentos()).toEqual({ tipo: 'sem-acesso' });
    expect(chamadas).toEqual([null]);
  });
});
