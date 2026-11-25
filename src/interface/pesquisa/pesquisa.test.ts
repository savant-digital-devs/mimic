import { describe, expect, it } from 'vitest';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import { RESULTADO_VAZIO_DA_PESQUISA, type ResultadoDaPesquisa } from '../../compartilhado/pesquisa/contrato';
import { ATRASO_DA_DIGITACAO_MS, criarPesquisaGlobal, type PortaDaPesquisa, type RelogioDaPesquisa } from './pesquisa';

const projeto = { id: 'p1', pastaId: 'pasta1' };

const comResultado: ResultadoDaPesquisa = {
  ...RESULTADO_VAZIO_DA_PESQUISA,
  pastas: ['src'],
  totalDePastas: 1,
  arquivos: ['src\\a.ts'],
  totalDeArquivos: 1,
  texto: [{ relativo: 'src\\a.ts', total: 2, ocorrencias: [{ linha: 3, coluna: 0, trecho: 'alvo', inicio: 0, fim: 4 }, { linha: 5, coluna: 2, trecho: 'x alvo', inicio: 2, fim: 6 }] }],
  totalDeOcorrencias: 2,
};

type Pedido = Parameters<PortaDaPesquisa['pesquisar']>[0];

function montar() {
  const pedidos: Pedido[] = [];
  const respostas: Array<(r: Resultado<ResultadoDaPesquisa>) => void> = [];
  const porta: PortaDaPesquisa = {
    pesquisar: (e) => {
      pedidos.push(e);
      return new Promise((resolver) => respostas.push(resolver));
    },
  };
  let agora = 0;
  const agendados = new Map<number, { quando: number; funcao: () => void }>();
  let proximo = 1;
  const relogio: RelogioDaPesquisa = {
    setTimeout: (funcao, ms) => {
      const alca = proximo++;
      agendados.set(alca, { quando: agora + ms, funcao });
      return alca;
    },
    clearTimeout: (alca) => {
      agendados.delete(alca as number);
    },
  };
  const avancar = (ms: number): void => {
    agora += ms;
    for (const [alca, { quando, funcao }] of [...agendados]) {
      if (quando <= agora) {
        agendados.delete(alca);
        funcao();
      }
    }
  };
  const pesquisa = criarPesquisaGlobal(porta, relogio);
  const esperarResposta = () => new Promise<void>((resolver) => setTimeout(resolver, 0));
  return { pesquisa, pedidos, respostas, avancar, esperarResposta };
}

describe('pesquisa global (estado)', () => {
  it('abre vazia, com o foco pedido, e fecha sem perder o projeto', () => {
    const { pesquisa } = montar();
    pesquisa.abrir(projeto);
    expect(pesquisa.obter()).toMatchObject({ aberta: true, projeto, consulta: '', fase: 'ociosa', pedidoDeFoco: 1 });
    pesquisa.abrir(projeto);
    expect(pesquisa.obter().pedidoDeFoco).toBe(2);
    pesquisa.fechar();
    expect(pesquisa.obter()).toMatchObject({ aberta: false, projeto });
  });

  it('espera 250 ms depois da última tecla antes de perguntar ao principal', () => {
    const { pesquisa, pedidos, avancar } = montar();
    pesquisa.abrir(projeto);
    pesquisa.digitar('a');
    avancar(200);
    pesquisa.digitar('al');
    avancar(200);
    expect(pedidos).toHaveLength(0);
    expect(pesquisa.obter().fase).toBe('aguardando');
    avancar(ATRASO_DA_DIGITACAO_MS - 200);
    expect(pedidos).toEqual([{ projetoId: 'p1', pastaId: 'pasta1', consulta: 'al', maiusculas: false, palavraInteira: false }]);
    expect(pesquisa.obter().fase).toBe('buscando');
  });

  it('a resposta vira o modelo, com o primeiro item selecionado', async () => {
    const { pesquisa, respostas, avancar, esperarResposta } = montar();
    pesquisa.abrir(projeto);
    pesquisa.digitar('alvo');
    avancar(ATRASO_DA_DIGITACAO_MS);
    respostas[0]?.(ok(comResultado));
    await esperarResposta();
    const retrato = pesquisa.obter();
    expect(retrato.fase).toBe('pronta');
    expect(retrato.modelo?.navegaveis).toHaveLength(4);
    expect(retrato.selecionado).toBe(0);
    expect(pesquisa.escolhido()).toMatchObject({ tipo: 'pasta', relativo: 'src' });
  });

  it('resposta de pergunta antiga é descartada', async () => {
    const { pesquisa, respostas, avancar, esperarResposta } = montar();
    pesquisa.abrir(projeto);
    pesquisa.digitar('a');
    avancar(ATRASO_DA_DIGITACAO_MS);
    pesquisa.digitar('al');
    avancar(ATRASO_DA_DIGITACAO_MS);
    respostas[1]?.(ok({ ...comResultado, pastas: [], totalDePastas: 0 }));
    respostas[0]?.(ok(comResultado));
    await esperarResposta();
    expect(pesquisa.obter().modelo?.pastas).toHaveLength(0);
  });

  it('apagar o texto limpa o resultado e cancela a pergunta que esperava', async () => {
    const { pesquisa, pedidos, respostas, avancar, esperarResposta } = montar();
    pesquisa.abrir(projeto);
    pesquisa.digitar('alvo');
    avancar(ATRASO_DA_DIGITACAO_MS);
    respostas[0]?.(ok(comResultado));
    await esperarResposta();
    pesquisa.digitar('alvo2');
    pesquisa.digitar('');
    avancar(ATRASO_DA_DIGITACAO_MS * 2);
    expect(pedidos).toHaveLength(1);
    expect(pesquisa.obter()).toMatchObject({ fase: 'ociosa', modelo: null, selecionado: -1 });
  });

  it('texto só de espaços não pergunta nada', () => {
    const { pesquisa, pedidos, avancar } = montar();
    pesquisa.abrir(projeto);
    pesquisa.digitar('   ');
    avancar(ATRASO_DA_DIGITACAO_MS);
    expect(pedidos).toHaveLength(0);
    expect(pesquisa.obter().fase).toBe('ociosa');
  });

  it('as opções refazem a pergunta na hora, com o valor novo', () => {
    const { pesquisa, pedidos, avancar } = montar();
    pesquisa.abrir(projeto);
    pesquisa.digitar('alvo');
    avancar(ATRASO_DA_DIGITACAO_MS);
    pesquisa.alternarMaiusculas();
    pesquisa.alternarPalavraInteira();
    expect(pedidos.map((p) => [p.maiusculas, p.palavraInteira])).toEqual([
      [false, false],
      [true, false],
      [true, true],
    ]);
    expect(pesquisa.obter()).toMatchObject({ maiusculas: true, palavraInteira: true });
  });

  it('principal ainda indexando: mostra o estado e refaz a pergunta quando a lista fica pronta', async () => {
    const { pesquisa, pedidos, respostas, avancar, esperarResposta } = montar();
    pesquisa.abrir(projeto);
    pesquisa.digitar('alvo');
    avancar(ATRASO_DA_DIGITACAO_MS);
    respostas[0]?.(ok({ ...RESULTADO_VAZIO_DA_PESQUISA, estado: 'indexando' }));
    await esperarResposta();
    expect(pesquisa.obter().fase).toBe('indexando');
    pesquisa.indiceMudou({ projetoId: 'outro', pastaId: 'x', estado: 'pronto' });
    expect(pedidos).toHaveLength(1);
    pesquisa.indiceMudou({ projetoId: 'p1', pastaId: 'pasta1', estado: 'pronto' });
    expect(pedidos).toHaveLength(2);
  });

  it('falha do principal vira a fase de erro, e exceção também', async () => {
    const { pesquisa, respostas, avancar, esperarResposta } = montar();
    pesquisa.abrir(projeto);
    pesquisa.digitar('alvo');
    avancar(ATRASO_DA_DIGITACAO_MS);
    respostas[0]?.(falha('INESPERADO'));
    await esperarResposta();
    expect(pesquisa.obter()).toMatchObject({ fase: 'erro', modelo: null });

    const porta: PortaDaPesquisa = { pesquisar: () => Promise.reject(new Error('quebrou')) };
    const outra = criarPesquisaGlobal(porta, { setTimeout: (funcao) => { funcao(); return 1; }, clearTimeout: () => undefined });
    outra.abrir(projeto);
    outra.digitar('alvo');
    await esperarResposta();
    expect(outra.obter().fase).toBe('erro');
  });

  it('resultado sem nada deixa nenhum item selecionado', async () => {
    const { pesquisa, respostas, avancar, esperarResposta } = montar();
    pesquisa.abrir(projeto);
    pesquisa.digitar('zzz');
    avancar(ATRASO_DA_DIGITACAO_MS);
    respostas[0]?.(ok(RESULTADO_VAZIO_DA_PESQUISA));
    await esperarResposta();
    expect(pesquisa.obter()).toMatchObject({ fase: 'pronta', selecionado: -1 });
    expect(pesquisa.escolhido()).toBeNull();
  });

  it('as setas dão a volta e PageUp e PageDown param nas pontas', async () => {
    const { pesquisa, respostas, avancar, esperarResposta } = montar();
    pesquisa.abrir(projeto);
    pesquisa.digitar('alvo');
    avancar(ATRASO_DA_DIGITACAO_MS);
    respostas[0]?.(ok(comResultado));
    await esperarResposta();
    pesquisa.mover(-1);
    expect(pesquisa.obter().selecionado).toBe(3);
    pesquisa.mover(1);
    expect(pesquisa.obter().selecionado).toBe(0);
    pesquisa.mover(10, false);
    expect(pesquisa.obter().selecionado).toBe(3);
    pesquisa.mover(-10, false);
    expect(pesquisa.obter().selecionado).toBe(0);
    pesquisa.selecionar(2);
    expect(pesquisa.escolhido()).toMatchObject({ tipo: 'ocorrencia', relativo: 'src\\a.ts' });
    pesquisa.selecionar(99);
    expect(pesquisa.obter().selecionado).toBe(2);
  });

  it('reabrir o mesmo projeto lembra o texto e as opções e pergunta de novo; outro projeto começa do zero', () => {
    const { pesquisa, pedidos, avancar } = montar();
    pesquisa.abrir(projeto);
    pesquisa.digitar('alvo');
    pesquisa.alternarMaiusculas();
    avancar(ATRASO_DA_DIGITACAO_MS);
    pesquisa.fechar();
    const antes = pedidos.length;
    pesquisa.abrir(projeto);
    expect(pesquisa.obter()).toMatchObject({ consulta: 'alvo', maiusculas: true });
    expect(pedidos).toHaveLength(antes + 1);
    pesquisa.abrir({ id: 'p2', pastaId: 'pasta2' });
    expect(pesquisa.obter()).toMatchObject({ consulta: '', maiusculas: false, projeto: { id: 'p2', pastaId: 'pasta2' } });
  });

  it('fechada, ignora tecla e resposta atrasada', async () => {
    const { pesquisa, respostas, avancar, esperarResposta } = montar();
    pesquisa.abrir(projeto);
    pesquisa.digitar('alvo');
    avancar(ATRASO_DA_DIGITACAO_MS);
    pesquisa.fechar();
    respostas[0]?.(ok(comResultado));
    await esperarResposta();
    expect(pesquisa.obter()).toMatchObject({ aberta: false, modelo: null });
    pesquisa.digitar('outra');
    expect(pesquisa.obter().consulta).toBe('alvo');
  });
});
