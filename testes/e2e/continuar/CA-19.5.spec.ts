import { rmSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { abasDoProjeto, claudeNumaAba, dormir, esperarAbasVivas, esperarGuardado, retomadasDe } from '../../apoio/continuar';
import { criarProjeto } from '../../apoio/projeto-de-teste';
import { abrirPelaInterface, esperarPronto, idDoProjeto } from '../../apoio/projetos-na-interface';
import { chamadasDoClaude, esperarPonte, mostrar } from '../../apoio/terminais-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';

// Fatia 20 (F-19, R-19.6): sem confiança no projeto, nada roda sozinho na partida. A aba volta como shell comum com a faixa
// "Esta aba tinha uma sessão do Claude" e o botão "Retomar sessão do Claude", que abre o shell de novo retomando a sessão.

test('CA-19.5 @terminal: sem confiança, a aba volta com a faixa e nada roda; o botão retoma', async () => {
  test.setTimeout(180_000);
  const pastaDados = pastaTemporaria('mimic-ca195-');
  const projeto = await criarProjeto('basico');
  const primeiro = await abrirMimic({ pastaDados });
  let reaberto: Awaited<ReturnType<typeof abrirMimic>> | undefined;
  try {
    await abrirPelaInterface(primeiro, projeto.pasta);
    const id = await idDoProjeto(primeiro.janela, projeto.pasta);
    const claude = await claudeNumaAba(primeiro);
    await esperarGuardado(pastaDados, id, { abas: [{ numero: 1, sessaoClaude: claude.sessao }] });
    await primeiro.matar();
    const chamadasAntes = chamadasDoClaude(primeiro.pastaPessoal).length;

    reaberto = await abrirMimic({ pastaDados, pastaPessoal: primeiro.pastaPessoal });
    const tela = reaberto.janela;
    await esperarPronto(tela);
    const [aba] = await esperarAbasVivas(tela, id, 1);
    expect(aba!.faixa).toBe('sessao-a-retomar');
    // A pessoa vai à visão Terminal (o terminal da ponte de teste não a trocou): a faixa e o botão estão na tela.
    await esperarPonte(tela);
    await mostrar(tela, aba!.id);
    const painel = tela.locator(`#painel-do-terminal-${aba!.id}`);
    await expect(painel.getByText('Esta aba tinha uma sessão do Claude')).toBeVisible();
    const botao = painel.getByRole('button', { name: 'Retomar sessão do Claude' });
    await expect(botao).toBeVisible();
    // Nada rodou sozinho: com a aba de pé mais 3 s, nenhuma chamada nova ao Claude.
    await dormir(3000);
    expect(chamadasDoClaude(primeiro.pastaPessoal).slice(chamadasAntes)).toEqual([]);

    await botao.click();
    await expect.poll(() => retomadasDe(primeiro.pastaPessoal, claude.sessao).length, { timeout: 30_000 }).toBe(1);
    // O shell novo ocupa o lugar e o número da aba, sem a faixa.
    await expect.poll(async () => (await abasDoProjeto(tela, id)).map((a) => [a.numero, a.faixa, a.id === aba!.id])).toEqual([[1, null, false]]);
    await expect(tela.getByText('Esta aba tinha uma sessão do Claude')).toHaveCount(0);
  } finally {
    await reaberto?.fechar();
    await primeiro.fechar();
    rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    await projeto.limpar();
  }
});
