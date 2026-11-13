import { mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { motivoDe } from '../../../src/compartilhado/erros';
import { pastaIndisponivel } from '../../../src/compartilhado/textos';
import { abrirMimic } from '../../apoio/abrir-mimic';
import {
  areaDoIndisponivel,
  botaoDoIndisponivel,
  gravarProjetos,
  itensDaArvore,
  projetoNoPrincipal,
  projetosDaBarra,
  seletorDeVisao,
  seletoresAbertos,
} from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';

// Plano 03, tarefa 14 (R-01.11; auditoria I7): "Localizar pasta" na área do indisponível. O principal abre o seletor (a
// interface nunca envia caminho, D-050); cancelar não muda nada; o caminho novo preserva id, nome e cor.

test('CA-01.6: "Localizar pasta" com o novo caminho devolve o projeto a disponível com o mesmo nome e a mesma cor', async () => {
  const pastaDados = pastaTemporaria('mimic-ca016-');
  const base = pastaTemporaria('mimic-ca016-pastas-');
  const antiga = join(base, 'loja');
  const nova = join(base, 'loja-movida');
  mkdirSync(join(antiga, 'src'), { recursive: true });
  writeFileSync(join(antiga, 'leia-me.txt'), 'loja\n');
  await gravarProjetos(pastaDados, [{ id: 'p1', nomeExibicao: 'Loja', cor: 'c4', pasta: antiga }], 'p1');
  // Movida com o Mimic fechado: na partida o projeto fica indisponível (e continua o ativo: não há outro disponível).
  renameSync(antiga, nova);
  const mimic = await abrirMimic({ pastaDados });
  const { janela } = mimic;
  try {
    const area = areaDoIndisponivel(janela);
    await expect(area.getByRole('heading', { level: 1 })).toHaveText(pastaIndisponivel(antiga, motivoDe('NAO_ENCONTRADO')));
    const indisponivel = [{ iniciais: 'LO', nome: 'Loja', cor: 'c4', ativo: true, estado: 'indisponivel' }];
    expect(await projetosDaBarra(janela)).toEqual(indisponivel);

    // Seletor cancelado: nada muda (o projeto, o caminho, a área e o foco no botão).
    const antes = await seletoresAbertos(janela);
    await janela.evaluate(() => window.mimicTeste!.sistema.proximaPasta(null));
    await botaoDoIndisponivel(janela, 'localizar').click();
    await expect.poll(() => seletoresAbertos(janela)).toBe(antes + 1);
    await expect(botaoDoIndisponivel(janela, 'localizar')).not.toHaveAttribute('aria-disabled', 'true');
    expect(await projetosDaBarra(janela)).toEqual(indisponivel);
    expect(await projetoNoPrincipal(janela, 'p1')).toMatchObject({ caminho: antiga, estado: 'indisponivel' });
    await expect(botaoDoIndisponivel(janela, 'localizar')).toBeFocused();
    await expect(janela.getByRole('alert')).toHaveCount(0);

    // O novo caminho: disponível, mesmo id, nome e cor; a árvore mostra a pasta nova e o seletor de visão volta.
    await janela.evaluate((p) => window.mimicTeste!.sistema.proximaPasta(p), nova);
    await botaoDoIndisponivel(janela, 'localizar').click();
    await expect.poll(async () => (await projetoNoPrincipal(janela, 'p1'))?.estado).toBe('disponivel');
    expect(await projetoNoPrincipal(janela, 'p1')).toMatchObject({ caminho: nova, nome: 'Loja', cor: 'c4' });
    await expect.poll(() => projetosDaBarra(janela)).toEqual([{ iniciais: 'LO', nome: 'Loja', cor: 'c4', ativo: true, estado: 'disponivel' }]);
    await expect(areaDoIndisponivel(janela)).toHaveCount(0);
    expect(readdirSync(nova).sort()).toEqual(['leia-me.txt', 'src']);
    await expect(itensDaArvore(janela)).toHaveText(['src', 'leia-me.txt']);
    await expect(seletorDeVisao(janela)).toBeVisible();
    await expect(janela.getByRole('contentinfo', { name: 'Barra de status' })).toContainText(nova);
    // O foco que estava em "Localizar pasta" (a área saiu) vai à árvore, não fica no corpo (D-135).
    await expect.poll(() => janela.evaluate(() => document.activeElement?.closest('[data-regiao]')?.getAttribute('data-regiao') ?? 'body')).toBe('arvore');
    await expect(janela.getByRole('alert')).toHaveCount(0);
    expect(mimic.violacoesDePolitica()).toEqual([]);
  } finally {
    await mimic.fechar();
    for (const pasta of [pastaDados, base]) rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
