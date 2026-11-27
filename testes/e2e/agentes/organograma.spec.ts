import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { montarProjetosJson } from '../../apoio/dados-do-mimic';
import { pastaTemporaria } from '../../apoio/temporaria';

// D-287: a aba Agentes e personas abre no organograma das equipes; a base (os Maculados) não aparece e o clique num cartão
// abre a persona no editor.

let mimic: MimicAberto;
let base: string;

const agente = (nome: string, papel: string, equipe: string, nivel: string) =>
  `---\nname: ${nome.toLowerCase()}\ndescription: "${papel}"\nmodel: sonnet\nmimic: ${JSON.stringify({ nome, papel, matiz: 'rosa', equipe, nivel })}\n---\n\nCorpo de ${nome}.\n`;

test.beforeAll(async () => {
  base = pastaTemporaria('mimic-organograma-');
  const pasta = join(base, 'loja');
  mkdirSync(pasta, { recursive: true });
  writeFileSync(join(pasta, 'leia.md'), '# Loja\n');
  const pastaDados = join(base, 'dados');
  mkdirSync(join(pastaDados, 'dados'), { recursive: true });
  writeFileSync(join(pastaDados, 'dados', 'projetos.json'), JSON.stringify(montarProjetosJson([{ id: 'p-loja', nomeExibicao: 'Loja', cor: 'c1', pasta }], 'p-loja'), null, 2));
  mimic = await abrirMimic({ pastaDados });
  const userData = await mimic.app.evaluate(({ app }) => app.getPath('userData'));
  const agentes = join(userData, 'claude-de-teste', 'agents');
  mkdirSync(agentes, { recursive: true });
  writeFileSync(join(agentes, 'radahn.md'), agente('Radahn', 'Líder de QA', 'qa', 'lider'));
  writeFileSync(join(agentes, 'yura.md'), agente('Yura', 'Segurança', 'qa', 'capitao'));
  writeFileSync(join(agentes, 'blaidd.md'), agente('Blaidd', 'Bordas', 'qa', 'capitao'));
  writeFileSync(join(agentes, 'maculado.md'), agente('Maculado', 'Batedor (base)', 'qa', 'base'));
  writeFileSync(join(agentes, 'rennala.md'), agente('Rennala', 'Líder de produto e investigação', 'produto', 'lider'));
  writeFileSync(join(agentes, 'ansbach.md'), agente('Ansbach', 'Segurança', 'produto', 'capitao'));
  // Um PNG de 1×1 como foto do Radahn: o cartão dele mostra a imagem no lugar da inicial.
  mkdirSync(join(agentes, 'avatares'), { recursive: true });
  writeFileSync(join(agentes, 'avatares', 'radahn.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
});

test.afterAll(async () => {
  await mimic?.fechar();
  rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

test('organograma: líderes no topo, capitães abaixo, Maculados fora; o cartão abre o editor', async () => {
  const { janela } = mimic;
  await janela.getByRole('button', { name: /^Agentes e personas/ }).click();
  const qa = janela.getByRole('region', { name: 'Equipe QA' });
  const produto = janela.getByRole('region', { name: 'Equipe Produto e investigação' });
  await expect(qa.locator('.organograma__topo')).toContainText('Radahn');
  await expect(qa.locator('.organograma__capitaes')).toContainText('Blaidd');
  await expect(qa.locator('.organograma__capitaes')).toContainText('Yura');
  await expect(produto.locator('.organograma__topo')).toContainText('Rennala');
  await expect(produto.locator('.organograma__capitaes')).toContainText('Ansbach');
  await expect(janela.locator('.organograma')).not.toContainText('Maculado');
  await expect(qa.locator('.organograma__topo img')).toHaveAttribute('src', /^data:image\/png;base64,/);
  await expect(janela.locator('.organograma')).not.toContainText('Sem equipe');
  await janela.screenshot({ path: join('saida', 'relatorios', 'organograma.png') });

  await qa.getByRole('button', { name: /Yura/ }).click();
  await expect(janela.getByRole('button', { name: 'Editar personas' })).toHaveAttribute('aria-pressed', 'true');
  await expect(janela.locator('.tela-agentes__corpo')).toContainText('Yura');
});
