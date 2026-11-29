import { rmSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { claudeNumaAba } from '../../apoio/continuar';
import { avisosDaLista, janelaComFoco, listaDoSino, sino, visaoDoSino } from '../../apoio/notificacoes';
import { criarProjeto, type ProjetoDeTeste } from '../../apoio/projeto-de-teste';
import { ativarProjetoNaPosicao, esperarPronto, gravarWorkspaces } from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';
import { definirStatusDoClaude, sessoesDoClaude } from '../../apoio/terminais-na-interface';

// Fatia 19 (F-18, D-316, decisão 1): "Agente aguardando" pelo `status` da sessão do Claude (o substituto, sinal
// `claude-status`) num terminal fora da tela; o clique leva ao projeto, à visão Terminal e à aba, e o aviso some; fechar o
// terminal também o tira.

interface Montado {
  mimic: MimicAberto;
  terminalId: string;
  pid: number;
  limpar(): Promise<void>;
}

/** Dois projetos num workspace; o Claude (substituto) numa aba do segundo; o primeiro ativo, com a janela com foco. */
async function montar(): Promise<Montado> {
  const pastaDados = pastaTemporaria('mimic-ca183-');
  const projetos: ProjetoDeTeste[] = [await criarProjeto('basico'), await criarProjeto('basico')];
  await gravarWorkspaces(
    pastaDados,
    [
      { id: 'p1', nomeExibicao: 'primeiro', cor: 'c1', pasta: projetos[0]!.pasta, workspaceId: 'w1' },
      { id: 'p2', nomeExibicao: 'segundo', cor: 'c2', pasta: projetos[1]!.pasta, workspaceId: 'w1' },
    ],
    'p2',
    [{ id: 'w1', nome: 'Trabalho', icone: 'pasta', cor: 'c1', tema: 'padrao', perfil: null }],
  );
  const mimic = await abrirMimic({ pastaDados });
  await esperarPronto(mimic.janela);
  const { terminalId, pid } = await claudeNumaAba(mimic);
  await ativarProjetoNaPosicao(mimic.janela, 0);
  await janelaComFoco(mimic);
  return {
    mimic,
    terminalId,
    pid,
    async limpar() {
      await mimic.fechar();
      for (const p of projetos) await p.limpar();
      rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
}

async function statusDoClaude(montado: Montado, status: 'busy' | 'idle' | 'waiting'): Promise<void> {
  definirStatusDoClaude(montado.mimic.pastaPessoal, status);
  await expect.poll(() => sessoesDoClaude(montado.mimic.pastaPessoal).find((s) => s.pid === montado.pid)?.status, { timeout: 15_000 }).toBe(status);
}

test('CA-18.3 @terminal: claude-status waiting num terminal de projeto em segundo plano gera "Agente aguardando"; clicar leva à aba; o aviso some', async () => {
  test.setTimeout(150_000);
  const montado = await montar();
  try {
    const { janela } = montado.mimic;
    await statusDoClaude(montado, 'waiting');
    await expect(sino(janela)).toHaveAccessibleName('Notificações, 1 não lidas', { timeout: 20_000 });
    await sino(janela).click();
    const grupo = listaDoSino(janela).getByRole('group', { name: 'Trabalho' });
    await expect(grupo.locator('[data-aviso-id]')).toHaveCount(1);
    await expect(grupo.locator('[data-aviso-id]')).toContainText('Agente aguardando');
    await expect(grupo.locator('[data-aviso-id]')).toContainText('segundo');

    await grupo.locator('[data-aviso-id]').click();
    await expect(listaDoSino(janela)).toHaveCount(0);
    await expect.poll(async () => {
      const r = await janela.evaluate(() => window.mimic.projetos.listar({}));
      return r.ok ? r.valor.ativoId : null;
    }).toBe('p2');
    await expect(janela.getByRole('tablist', { name: 'Terminais' }).locator('[role="tab"][aria-selected="true"]')).toHaveAttribute('id', `aba-do-terminal-${montado.terminalId}`);
    // Visível com a janela em foco: o aviso some.
    await janelaComFoco(montado.mimic);
    await expect.poll(async () => (await visaoDoSino(janela)).grupos.length, { timeout: 10_000 }).toBe(0);
    await expect(sino(janela)).toHaveAccessibleName('Notificações, 0 não lidas');
  } finally {
    await montado.limpar();
  }
});

test('CA-18.16 @terminal: fechar o terminal tira o aviso', async () => {
  test.setTimeout(150_000);
  const montado = await montar();
  try {
    const { janela } = montado.mimic;
    await statusDoClaude(montado, 'waiting');
    await expect(sino(janela)).toHaveAccessibleName('Notificações, 1 não lidas', { timeout: 20_000 });
    await sino(janela).click();
    await expect(avisosDaLista(janela)).toHaveCount(1);
    expect(await janela.evaluate((id) => window.mimic.terminais.fechar({ terminalId: id }), montado.terminalId)).toEqual({ ok: true, valor: null });
    await expect(avisosDaLista(janela)).toHaveCount(0, { timeout: 15_000 });
    await expect(listaDoSino(janela).getByText('Nenhuma notificação')).toBeVisible();
    await expect(sino(janela)).toHaveAccessibleName('Notificações, 0 não lidas');
  } finally {
    await montado.limpar();
  }
});
