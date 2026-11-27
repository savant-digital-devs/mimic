import { rmSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { abasDoProjeto, dormir, esperarAbasVivas, esperarGuardado, shellsDosTerminais } from '../../apoio/continuar';
import { aindaExistem } from '../../apoio/processos';
import { criarProjeto } from '../../apoio/projeto-de-teste';
import { abrirPelaInterface, esperarPronto, icones, idDoProjeto } from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';
import { interfaceGravada, ladoNaTela, regiaoComFoco } from '../../apoio/visoes';

// Fatia 20 (F-19, R-19.5): as abas de terminal de cada projeto voltam na partida, com a aba ativa de antes; as recriadas não
// mudam a visão nem pedem foco, e cada shell é novo.

const abaSelecionada = (janela: Page) => janela.getByRole('tablist', { name: 'Terminais' }).locator('[role="tab"][aria-selected="true"]');

/** Cria uma aba no projeto ativo como a pessoa (Ctrl+Shift+') e espera ela aparecer. */
async function novaAba(janela: Page, projetoId: string): Promise<string> {
  const antes = (await abasDoProjeto(janela, projetoId)).map((a) => a.id);
  await janela.keyboard.press("Control+Shift+'");
  let nova = '';
  await expect
    .poll(async () => {
      nova = (await abasDoProjeto(janela, projetoId)).find((a) => !antes.includes(a.id))?.id ?? '';
      return nova;
    })
    .not.toBe('');
  return nova;
}

test('CA-19.1 @terminal: as abas voltam com a ativa de antes, a visão e o foco não mudam e cada shell é novo', async () => {
  test.setTimeout(180_000);
  const pastaDados = pastaTemporaria('mimic-ca191-');
  const projetos = [await criarProjeto('basico'), await criarProjeto('basico')];
  const primeiro = await abrirMimic({ pastaDados });
  let reaberto: Awaited<ReturnType<typeof abrirMimic>> | undefined;
  try {
    const { janela } = primeiro;
    for (const projeto of projetos) await abrirPelaInterface(primeiro, projeto.pasta);
    const a = await idDoProjeto(janela, projetos[0]!.pasta);
    const b = await idDoProjeto(janela, projetos[1]!.pasta);

    // B com a aba 1.
    await icones(janela).nth(1).click();
    await expect(icones(janela).nth(1)).toHaveAttribute('aria-current', 'true');
    await novaAba(janela, b);
    // A com as abas 1, 2 e 3; a 2 fechada e a 3 ativa.
    await icones(janela).nth(0).click();
    await expect(icones(janela).nth(0)).toHaveAttribute('aria-current', 'true');
    const [, dois, tres] = [await novaAba(janela, a), await novaAba(janela, a), await novaAba(janela, a)];
    await esperarAbasVivas(janela, a, 3);
    expect(await janela.evaluate((id) => window.mimic.terminais.fechar({ terminalId: id }), dois!)).toEqual({ ok: true, valor: null });
    await janela.locator(`#aba-do-terminal-${tres!}`).click();
    await expect(abaSelecionada(janela)).toHaveAttribute('id', `aba-do-terminal-${tres!}`);
    // O clique deixa o foco no lado do terminal.
    await expect.poll(() => regiaoComFoco(janela)).toBe('terminal');

    await esperarGuardado(pastaDados, a, { abaAtiva: 3, abas: [{ numero: 1 }, { numero: 3 }] });
    await esperarGuardado(pastaDados, b, { abaAtiva: 1, abas: [{ numero: 1 }] });
    const visaoAntes = (await interfaceGravada(janela, a)).visao;
    const focoAntes = await regiaoComFoco(janela);
    const shellsAntes = [...(await shellsDosTerminais(primeiro)).values()];
    expect(shellsAntes).toHaveLength(3);
    // `matar()` 3 s depois da última mudança.
    await dormir(3000);
    await primeiro.matar();

    reaberto = await abrirMimic({ pastaDados, pastaPessoal: primeiro.pastaPessoal });
    const tela = reaberto.janela;
    await esperarPronto(tela);
    const abasDeA = await esperarAbasVivas(tela, a, 2);
    expect(abasDeA.map((aba) => aba.numero)).toEqual([1, 3]);
    expect((await esperarAbasVivas(tela, b, 1)).map((aba) => aba.numero)).toEqual([1]);
    // A 3 é a ativa na tela, a visão é a de antes e o foco não foi puxado para outra região.
    const ativaDeA = abasDeA.find((aba) => aba.numero === 3)!;
    await expect(abaSelecionada(tela)).toHaveAttribute('id', `aba-do-terminal-${ativaDeA.id}`);
    expect((await interfaceGravada(tela, a)).visao).toBe(visaoAntes);
    expect(await ladoNaTela(tela, 'terminal')).toBe(true);
    // O foco de cada região não é guardado entre partidas: o que se confere é que as abas recriadas não o pediram (R-06.9 não
    // vale para elas), nem depois de todos os shells de pé.
    await dormir(1000);
    expect(focoAntes).toBe('terminal');
    expect(await regiaoComFoco(tela)).not.toBe('terminal');
    // Cada shell é novo: PIDs com data de criação diferentes, e os de antes não existem mais.
    const shellsDepois = [...(await shellsDosTerminais(reaberto)).values()];
    expect(shellsDepois).toHaveLength(3);
    for (const novo of shellsDepois) expect(shellsAntes.some((antigo) => antigo.pid === novo.pid && antigo.criado === novo.criado)).toBe(false);
    expect(aindaExistem(shellsAntes)).toEqual([]);
  } finally {
    await reaberto?.fechar();
    await primeiro.fechar();
    rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    for (const projeto of projetos) await projeto.limpar();
  }
});
