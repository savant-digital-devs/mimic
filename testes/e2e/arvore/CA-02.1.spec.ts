import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { expect, test } from '@playwright/test';
import { listaDaArvore } from '../../apoio/arvore-na-interface';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { abrirPelaInterface, arvore, itensDaArvore, textosDaArvoreInteira } from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';

// CA-02.1 (fatia 03, dívida da D-143): a raiz ordenada, pastas primeiro, em ordem natural sem caixa nem acento (D-125), e
// `.git` fora da árvore, como pasta num repositório e como arquivo num worktree (R-02.1).

test('CA-02.1: a raiz com Beta alfa Ápice zeta.ts Árvore.md e .git aparece como alfa Ápice Beta Árvore.md zeta.ts, sem .git', async () => {
  const base = pastaTemporaria('mimic-teste-ca-02-1-');
  const pasta = join(base, 'ordem');
  for (const nome of ['Beta', 'alfa', 'Ápice', join('.git', 'refs')]) mkdirSync(join(pasta, nome), { recursive: true });
  writeFileSync(join(pasta, '.git', 'HEAD'), 'ref: refs/heads/main\n');
  for (const nome of ['zeta.ts', 'Árvore.md']) writeFileSync(join(pasta, nome), `${nome}\n`);
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await abrirPelaInterface(mimic, pasta);
    await expect(arvore(janela).getByRole('tree', { name: basename(pasta) })).toBeVisible();
    await expect(itensDaArvore(janela)).toHaveCount(5);
    expect(await textosDaArvoreInteira(janela)).toEqual(['alfa', 'Ápice', 'Beta', 'Árvore.md', 'zeta.ts']);
    // Pastas antes: as três primeiras são pastas (fechadas), as duas últimas arquivos.
    const tipos = await listaDaArvore(janela)
      .getByRole('treeitem')
      .evaluateAll((linhas) => linhas.map((li) => `${li.getAttribute('data-tipo')}:${li.getAttribute('aria-expanded') ?? '-'}`));
    expect(tipos).toEqual(['pasta:false', 'pasta:false', 'pasta:false', 'arquivo:-', 'arquivo:-']);
    await expect(arvore(janela).getByText('.git', { exact: true })).toHaveCount(0);
    expect(mimic.requisicoesBarradas()).toEqual([]);
  } finally {
    await mimic.fechar();
    rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('CA-02.1: num worktree o arquivo .git não aparece na árvore', async () => {
  const base = pastaTemporaria('mimic-teste-ca-02-1-wt-');
  const pasta = join(base, 'worktree');
  mkdirSync(join(pasta, 'src'), { recursive: true });
  // Num worktree do git, `.git` é um arquivo com o endereço do repositório principal (gitdir).
  writeFileSync(join(pasta, '.git'), `gitdir: ${join(base, 'principal', '.git', 'worktrees', 'worktree').replaceAll('\\', '/')}\n`);
  writeFileSync(join(pasta, 'leia.txt'), 'x\n');
  writeFileSync(join(pasta, '.gitignore'), 'saida/\n');
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await abrirPelaInterface(mimic, pasta);
    await expect(itensDaArvore(janela).first()).toBeVisible();
    // `.gitignore` aparece (só o nome exato `.git` some), e o arquivo `.git` não.
    expect(await textosDaArvoreInteira(janela)).toEqual(['src', '.gitignore', 'leia.txt']);
    await expect(arvore(janela).getByRole('treeitem', { name: '.git', exact: true })).toHaveCount(0);
  } finally {
    await mimic.fechar();
    rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
