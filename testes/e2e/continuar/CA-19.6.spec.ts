import { rmSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { abasDoProjeto, esperarAbasVivas, guardadoNoDisco } from '../../apoio/continuar';
import { criarProjeto } from '../../apoio/projeto-de-teste';
import { abrirPelaInterface, esperarPronto, idDoProjeto } from '../../apoio/projetos-na-interface';
import { argumentosParaPrograma, criarTerminal, esperarPonte, mostrar, PASTA_DOS_PROGRAMAS } from '../../apoio/terminais-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';

// Fatia 20 (F-19, R-19.7): a aba que tinha um programa rodando (e não uma sessão do Claude) volta como shell comum com a faixa
// "Algo estava rodando nesta aba quando o Mimic fechou". "Dispensar" tira a faixa; rodar algo na aba também.

const FAIXA = 'Algo estava rodando nesta aba quando o Mimic fechou';

test('CA-19.6 @terminal: faixa "Algo estava rodando…" com dorme.mjs; Dispensar e rodar algo tiram', async () => {
  test.setTimeout(180_000);
  const pastaDados = pastaTemporaria('mimic-ca196-');
  const projeto = await criarProjeto('basico');
  const primeiro = await abrirMimic({ pastaDados });
  let reaberto: Awaited<ReturnType<typeof abrirMimic>> | undefined;
  try {
    await abrirPelaInterface(primeiro, projeto.pasta);
    const id = await idDoProjeto(primeiro.janela, projeto.pasta);
    await esperarPonte(primeiro.janela);
    // Duas abas com o programa rodando: uma para o "Dispensar", a outra para o "rodar algo".
    const dorme = argumentosParaPrograma(PASTA_DOS_PROGRAMAS, 'dorme.mjs', 600_000);
    await criarTerminal(primeiro.janela, dorme);
    await criarTerminal(primeiro.janela, dorme);
    await expect
      .poll(() => guardadoNoDisco(pastaDados)?.projetos[id]?.abas.map((a) => a.rodando), { timeout: 30_000 })
      .toEqual([true, true]);
    await primeiro.matar();

    reaberto = await abrirMimic({ pastaDados, pastaPessoal: primeiro.pastaPessoal });
    const tela = reaberto.janela;
    await esperarPronto(tela);
    const [umaAba, outraAba] = await esperarAbasVivas(tela, id, 2);
    expect([umaAba!.faixa, outraAba!.faixa]).toEqual(['rodava', 'rodava']);
    await esperarPonte(tela);

    // Dispensar tira a faixa da aba.
    await mostrar(tela, umaAba!.id);
    const painelUm = tela.locator(`#painel-do-terminal-${umaAba!.id}`);
    await expect(painelUm.getByText(FAIXA)).toBeVisible();
    await painelUm.getByRole('button', { name: 'Dispensar' }).click();
    await expect(painelUm.getByText(FAIXA)).toHaveCount(0);
    await expect.poll(async () => (await abasDoProjeto(tela, id)).find((a) => a.id === umaAba!.id)?.faixa).toBeNull();

    // Rodar algo na outra aba também tira a faixa.
    await mostrar(tela, outraAba!.id);
    const painelDois = tela.locator(`#painel-do-terminal-${outraAba!.id}`);
    await expect(painelDois.getByText(FAIXA)).toBeVisible();
    await tela.evaluate((i) => window.mimicTeste!.escreverNoTerminal(i, 'node -e "setTimeout(() => {}, 8000)"\r'), outraAba!.id);
    await expect(painelDois.getByText(FAIXA)).toHaveCount(0, { timeout: 30_000 });
  } finally {
    await reaberto?.fechar();
    await primeiro.fechar();
    rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    await projeto.limpar();
  }
});
