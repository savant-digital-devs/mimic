import { expect, test } from '@playwright/test';
import { abrirComDados, opcaoDaVisao } from '../../apoio/visoes';
import { argumentosParaPrograma, criarTerminal, esperarPonte, PASTA_DOS_PROGRAMAS } from '../../apoio/terminais-na-interface';

// Em desenvolvimento o StrictMode monta a visão, desmonta e monta de novo antes de qualquer porta chegar. Cada pedido de
// porta precisa casar com a sua resposta: a sessão descartada não pode fechar a porta que a sessão viva usa.
test('montar, desmontar e remontar a visão no mesmo instante deixa o terminal com saída', async () => {
  // A área de terminais está na visão Terminal de um projeto (D-074, plano 03, tarefa 12).
  const { mimic, limpar } = await abrirComDados('3-projetos');
  const { janela } = mimic;
  try {
    await esperarPonte(janela);
    await opcaoDaVisao(janela, 'Terminal').click();
    const id = await criarTerminal(janela, argumentosParaPrograma(PASTA_DOS_PROGRAMAS, 'linhas.mjs', 3000, 100));
    await expect.poll(() => janela.getByRole('navigation', { name: 'Terminais' }).getByRole('button').count()).toBe(1);
    const primeiraSaida = await janela.evaluate((i) => window.mimicTeste!.remontarSessao(i), id);
    expect(primeiraSaida).toContain('linha');
    expect(mimic.violacoesDePolitica()).toEqual([]);
  } finally {
    await limpar();
  }
});
