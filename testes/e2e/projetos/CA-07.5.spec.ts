import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { abrirPelaInterface, botoesDeWorkspace, projetosDaBarra } from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';

// Plano 03, tarefa 13 (F-07, R-01.5): os nomes do CA-07.5 na tela. O nome de exibição vem do nome da pasta ao abrir (D-109),
// então os projetos entram por "Abrir pasta…" com o seletor de teste. A regra pura das iniciais está em
// src/compartilhado/projetos/CA-07.5.test.ts. Reescrito no plano 18a, tarefa 17: R-01.5 alterada por F-17 ("Alterações em
// regras vigentes"): os ícones de projeto com as iniciais saíram da coluna; cada projeto aparece no seletor de projetos
// (R-17.4) com a marca da cor e o nome inteiro, e a coluna só tem o botão do workspace, sem iniciais (R-17.1).

test('CA-07.5: projetos das pastas .github, _old, x e my app aparecem no seletor com o nome inteiro, sem iniciais na coluna', async () => {
  const base = pastaTemporaria('mimic-iniciais-');
  const nomes = ['.github', '_old', 'x', 'my app'];
  const mimic = await abrirMimic();
  try {
    const { janela } = mimic;
    for (const [i, nome] of nomes.entries()) {
      const pasta = join(base, nome);
      mkdirSync(pasta);
      await abrirPelaInterface(mimic, pasta);
      await expect.poll(async () => (await projetosDaBarra(janela)).map((p) => p.nome)).toEqual(nomes.slice(0, i + 1));
    }
    // Todos no mesmo workspace (o primeiro criou, os outros entraram por "Adicionar a"), com a cor de cada um.
    expect(await projetosDaBarra(janela)).toEqual(nomes.map((nome, i) => ({ iniciais: '', nome, cor: `c${i + 1}`, ativo: i === nomes.length - 1, estado: 'disponivel' })));
    await expect(botoesDeWorkspace(janela)).toHaveCount(1);
    await expect(botoesDeWorkspace(janela)).toHaveText('');
  } finally {
    await mimic.fechar();
    rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
