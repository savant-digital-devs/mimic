import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { chamarGancho, claudeNumaAba, confiar, esperarAbasVivas, esperarGuardado, guardadoNoDisco, retomadasDe } from '../../apoio/continuar';
import { criarProjeto, type ProjetoDeTeste } from '../../apoio/projeto-de-teste';
import { abrirPelaInterface, esperarPronto, idDoProjeto } from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';

// Fatia 20 (F-19, R-19.4): o estado das abas é congelado no começo do encerramento, antes de os terminais (e o Claude) serem
// encerrados. Pelo X ("Encerrar e fechar"), pelo "Reiniciar" da atualização e pelo fim da sessão do Windows (com o Claude
// morto antes do Mimic, como o Windows faz), a reabertura retoma a sessão.

type Saida = (mimic: MimicAberto, claude: { pid: number }) => Promise<void>;

/** Espera o processo do Mimic sair sozinho. */
async function esperarSair(mimic: MimicAberto): Promise<void> {
  const fechou = mimic.app.waitForEvent('close', { timeout: 60_000 });
  await fechou;
}

/** Monta o cenário, sai pelo caminho dado, reabre e devolve quantas vezes a sessão foi retomada na reabertura. */
async function cenario(prefixo: string, sair: Saida): Promise<number> {
  const pastaDados = pastaTemporaria(prefixo);
  const projeto: ProjetoDeTeste = await criarProjeto('basico');
  const primeiro = await abrirMimic({ pastaDados });
  let reaberto: MimicAberto | undefined;
  try {
    await abrirPelaInterface(primeiro, projeto.pasta);
    const id = await idDoProjeto(primeiro.janela, projeto.pasta);
    await confiar(primeiro.janela, id);
    const claude = await claudeNumaAba(primeiro);
    await esperarGuardado(pastaDados, id, { abas: [{ numero: 1, sessaoClaude: claude.sessao }] });

    const saiu = esperarSair(primeiro);
    await sair(primeiro, claude);
    await saiu;
    // O que ficou no disco é o de antes do encerramento: a sessão e a aba estão lá.
    expect(guardadoNoDisco(pastaDados)?.projetos[id]?.abas).toEqual([expect.objectContaining({ numero: 1, sessaoClaude: claude.sessao })]);

    reaberto = await abrirMimic({ pastaDados, pastaPessoal: primeiro.pastaPessoal });
    await esperarPronto(reaberto.janela);
    await esperarAbasVivas(reaberto.janela, id, 1);
    await expect.poll(() => retomadasDe(primeiro.pastaPessoal, claude.sessao).length, { timeout: 30_000 }).toBe(1);
    return retomadasDe(primeiro.pastaPessoal, claude.sessao).length;
  } finally {
    await reaberto?.fechar();
    // O primeiro já saiu sozinho: o fechar só solta as pastas (sem esperar um app que não existe mais).
    await Promise.race([primeiro.fechar(), new Promise((resolver) => setTimeout(resolver, 10_000))]);
    rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    await projeto.limpar();
  }
}

test('CA-19.3 @terminal: fechar pelo X com o Claude rodando ("Encerrar e fechar") e reabrir retoma', async () => {
  test.setTimeout(180_000);
  const retomadas = await cenario('mimic-ca193-x-', async (mimic) => {
    await mimic.app.evaluate(({ BrowserWindow }) => {
      setTimeout(() => BrowserWindow.getAllWindows()[0]?.close(), 0);
    });
    // O clique fecha a janela: a página some antes de o Playwright confirmar o clique.
    await mimic.janela
      .getByRole('button', { name: 'Encerrar e fechar' })
      .click()
      .catch((erro: unknown) => {
        if (!String(erro).includes('has been closed')) throw erro;
      });
  });
  expect(retomadas).toBe(1);
});

test('CA-19.3 @terminal: o "Reiniciar" da atualização e reabrir retoma', async () => {
  test.setTimeout(180_000);
  expect(await cenario('mimic-ca193-reiniciar-', (mimic) => chamarGancho(mimic, 'reiniciarSemRelancar'))).toBe(1);
});

test('CA-19.3 @terminal: o fim da sessão do Windows com o Claude morto antes do Mimic e reabrir retoma', async () => {
  test.setTimeout(180_000);
  const retomadas = await cenario('mimic-ca193-sessao-', async (mimic, claude) => {
    await chamarGancho(mimic, 'encerrarSessaoDoWindows');
    // O Windows encerra os processos logo depois do aviso: o Claude morre antes do Mimic sair (que sai 2 s depois).
    await new Promise((resolver) => setTimeout(resolver, 200));
    spawnSync('taskkill', ['/F', '/PID', String(claude.pid)], { windowsHide: true });
  });
  expect(retomadas).toBe(1);
});
