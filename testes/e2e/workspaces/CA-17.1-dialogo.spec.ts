import { mkdir, rm, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { expect, test } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { pastaTemporaria } from '../../apoio/temporaria';
import { regiaoComFoco } from '../../apoio/visoes';
import { abrirPastaNoDialogo, linhasDaProcura, repositorioDaProcura, visaoNoPrincipal } from '../../apoio/workspaces-na-interface';

// Plano 18a, tarefa 13 (F-17, R-17.8, R-17.9, CA-17.1 no diálogo): "Abrir pasta…" numa pasta com repositórios abre o diálogo
// "Novo workspace" com a procura. Durante a procura, "Procurando repositórios… <n> pastas" e "Cancelar" (a procura do artefato
// de teste espera `MIMIC_TESTE_PROCURA_LENTA_MS` antes de começar, para o andamento ficar na tela). Com `analise/` e `dev/`, só
// os 10 de `dev/` e a contagem dos de `analise/`; "Marcar todos" e "Desmarcar todos"; "Criar" leva os marcados.

test('CA-17.1: progresso e Cancelar; Marcar e Desmarcar todos; contagem de analise', async () => {
  const raiz = pastaTemporaria('mimic-procura-dialogo-');
  for (let i = 1; i <= 10; i++) await repositorioDaProcura(join(raiz, 'dev', `r${String(i).padStart(2, '0')}`), `https://github.com/acme/r${i}.git`);
  for (let i = 1; i <= 3; i++) await repositorioDaProcura(join(raiz, 'analise', `a${i}`));
  // Worktree (`.git` arquivo) não conta.
  await mkdir(join(raiz, 'dev', '.worktrees', 'w1'), { recursive: true });
  await writeFile(join(raiz, 'dev', '.worktrees', 'w1', '.git'), 'gitdir: ../../r01/.git/worktrees/w1\n');
  await writeFile(join(raiz, 'projetos.json'), JSON.stringify({ projetos: Array.from({ length: 10 }, (_, i) => ({ dev: `dev/r${String(i + 1).padStart(2, '0')}` })) }));
  const mimic = await abrirMimic({ env: { MIMIC_TESTE_PROCURA_LENTA_MS: '2000' } });
  const { janela } = mimic;
  try {
    // Durante a procura: o andamento e "Cancelar". Cancelar para a procura; o diálogo fica, sem lista.
    let dialogo = await abrirPastaNoDialogo(janela, raiz);
    await expect(dialogo.getByText(/^Procurando repositórios… \d+ pastas?$/)).toBeVisible();
    await dialogo.getByRole('button', { name: 'Cancelar a procura' }).click();
    await expect(dialogo.getByText(/^Procurando repositórios…/)).toHaveCount(0);
    await expect(dialogo.getByRole('button', { name: 'Cancelar a procura' })).toHaveCount(0);
    await expect(linhasDaProcura(dialogo)).toHaveCount(0);
    // Esc sem nada alterado fecha, e nada é criado.
    await janela.keyboard.press('Escape');
    await expect(dialogo).toHaveCount(0);
    expect((await visaoNoPrincipal(janela)).workspaces).toEqual([]);

    // De novo, até o fim: os 10 de dev/, na ordem do manifesto, todos marcados, e quantos de analise/ ficaram de fora.
    dialogo = await abrirPastaNoDialogo(janela, raiz);
    const linhas = linhasDaProcura(dialogo);
    await expect(linhas).toHaveCount(10, { timeout: 10_000 });
    const caixas = dialogo.getByRole('checkbox');
    await expect(caixas).toHaveCount(10);
    await expect(linhas.first()).toContainText('r01');
    await expect(linhas.first()).toContainText('acme/r1');
    await expect(linhas.last()).toContainText('r10');
    await expect(dialogo.getByText('3 repositórios de analise/ ficaram de fora')).toBeVisible();
    for (const caixa of await caixas.all()) await expect(caixa).toBeChecked();
    // O nome vem da pasta escolhida, com o foco inicial nele.
    await expect(dialogo.getByRole('textbox', { name: /^Nome/ })).toHaveValue(basename(raiz));
    await expect(dialogo.getByRole('textbox', { name: /^Nome/ })).toBeFocused();

    await dialogo.getByRole('button', { name: 'Desmarcar todos' }).click();
    for (const caixa of await caixas.all()) await expect(caixa).not.toBeChecked();
    await dialogo.getByRole('button', { name: 'Marcar todos', exact: true }).click();
    for (const caixa of await caixas.all()) await expect(caixa).toBeChecked();
    // Fica um marcado de fora; "Criar" leva só os marcados e ativa o workspace novo.
    await dialogo.getByRole('checkbox', { name: 'r10' }).uncheck();
    await dialogo.getByRole('button', { name: 'Criar' }).click();
    await expect(dialogo).toHaveCount(0);
    const visao = await visaoNoPrincipal(janela);
    expect(visao.workspaces.map((w) => w.nome)).toEqual([basename(raiz)]);
    expect(visao.workspaceAtivoId).toBe(visao.workspaces[0]!.id);
    expect(visao.projetos.map((p) => p.nome).sort()).toEqual(['r01', 'r02', 'r03', 'r04', 'r05', 'r06', 'r07', 'r08', 'r09']);
    // R-06.9 (D-135, item 3): primeira abertura, a tela inicial saiu da tela; o foco vai à árvore do ativo, nunca ao corpo.
    await expect.poll(() => regiaoComFoco(janela)).toBe('arvore');
  } finally {
    await mimic.fechar();
    await rm(raiz, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
