import { mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { motivoDe } from '../../../src/compartilhado/erros';
import { motivoJaEhAPastaDoProjeto, pastaIndisponivel, recusaDePasta } from '../../../src/compartilhado/textos';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { montarProjetosJson } from '../../apoio/dados-do-mimic';
import {
  abrirPelaInterface,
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

// D-138 (3): abrir a pasta de um projeto aberto e indisponível, reconhecida pela última chave, é um "Localizar" automático.
test('"Abrir projeto" na pasta de um projeto indisponível (pela última chave) grava o caminho novo e o devolve a disponível com o mesmo nome e cor', async () => {
  const pastaDados = pastaTemporaria('mimic-reencontro-');
  const base = pastaTemporaria('mimic-reencontro-pastas-');
  const nova = join(base, 'loja');
  const antiga = join(base, 'unidade-que-sumiu', 'loja');
  mkdirSync(join(nova, 'src'), { recursive: true });
  // Gravado num caminho que não existe mais (unidade remapeada), com a última chave da pasta de agora.
  const json = montarProjetosJson([{ id: 'p1', nomeExibicao: 'Loja', cor: 'c4', pasta: antiga }], 'p1') as { projetos: { pastas: { ultimaChave: string | null }[] }[] };
  json.projetos[0]!.pastas[0]!.ultimaChave = realpathSync.native(nova).toLowerCase();
  mkdirSync(join(pastaDados, 'dados'), { recursive: true });
  writeFileSync(join(pastaDados, 'dados', 'projetos.json'), `${JSON.stringify(json, null, 2)}\n`);
  const mimic = await abrirMimic({ pastaDados });
  const { janela } = mimic;
  try {
    await expect.poll(async () => (await projetoNoPrincipal(janela, 'p1'))?.estado).toBe('indisponivel');
    await abrirPelaInterface(mimic, nova);
    await expect.poll(async () => (await projetoNoPrincipal(janela, 'p1'))?.estado).toBe('disponivel');
    expect(await projetoNoPrincipal(janela, 'p1')).toMatchObject({ caminho: nova, nome: 'Loja', cor: 'c4' });
    await expect.poll(() => projetosDaBarra(janela)).toEqual([{ iniciais: 'LO', nome: 'Loja', cor: 'c4', ativo: true, estado: 'disponivel' }]);
    await expect(areaDoIndisponivel(janela)).toHaveCount(0);
    await expect(itensDaArvore(janela)).toHaveText(['src']);
    await expect(janela.getByRole('alert')).toHaveCount(0);
  } finally {
    await mimic.fechar();
  }
  try {
    // O caminho novo foi gravado (a próxima partida não verifica o antigo).
    const gravado = JSON.parse(readFileSync(join(pastaDados, 'dados', 'projetos.json'), 'utf8')) as { projetos: { id: string; pastas: { caminho: string }[] }[] };
    expect(gravado.projetos.find((p) => p.id === 'p1')?.pastas[0]?.caminho).toBe(nova);
  } finally {
    for (const pasta of [pastaDados, base]) rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

// D-138 (5): a mesma pasta de outro projeto aberto tem motivo próprio; a subpasta continua "está dentro do projeto".
test('"Localizar pasta" na pasta de outro projeto aberto é recusado com "já é a pasta do projeto <nome>" e nada muda', async () => {
  const pastaDados = pastaTemporaria('mimic-localizar-mesma-');
  const base = pastaTemporaria('mimic-localizar-mesma-pastas-');
  const loja = join(base, 'loja');
  const sumiu = join(base, 'api');
  mkdirSync(loja, { recursive: true });
  await gravarProjetos(
    pastaDados,
    [
      { id: 'p1', nomeExibicao: 'Loja', cor: 'c1', pasta: loja },
      { id: 'p2', nomeExibicao: 'Api', cor: 'c2', pasta: sumiu },
    ],
    'p1',
  );
  const mimic = await abrirMimic({ pastaDados });
  const { janela } = mimic;
  try {
    await expect.poll(async () => (await projetoNoPrincipal(janela, 'p2'))?.estado).toBe('indisponivel');
    await janela.evaluate((p) => window.mimicTeste!.sistema.proximaPasta(p), loja);
    // Pelo canal (o mesmo do botão da área do indisponível, que só aparece no ativo).
    await janela.evaluate(() => window.mimic.projetos.localizarPasta({ projetoId: 'p2' }));
    const texto = recusaDePasta(loja, motivoJaEhAPastaDoProjeto('Loja'));
    await expect(janela.getByRole('alert').filter({ hasText: texto }).locator('.aviso__texto')).toHaveText(texto);
    expect(await projetoNoPrincipal(janela, 'p2')).toMatchObject({ caminho: sumiu, estado: 'indisponivel' });
    expect(await projetoNoPrincipal(janela, 'p1')).toMatchObject({ caminho: loja, estado: 'disponivel' });
  } finally {
    await mimic.fechar();
    for (const pasta of [pastaDados, base]) rmSync(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
