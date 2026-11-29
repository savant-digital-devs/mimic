import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { avisosDaLista, consultarAvisosAgora, consultasDeAvisos, corpoDosAvisos, listaDoSino, sino, textoDaPasta, visaoDoSino } from '../../apoio/notificacoes';
import { criarPastaPessoal, escreverCenarioDoGh, pastaDoGh } from '../../apoio/pasta-pessoal';
import { criarProjeto, type ProjetoDeTeste } from '../../apoio/projeto-de-teste';
import { esperarPronto, gravarWorkspaces } from '../../apoio/projetos-na-interface';
import { criarRepositorio } from '../../apoio/repositorios';
import { pastaTemporaria } from '../../apoio/temporaria';

// Fatia 19 (F-18, D-316): os avisos das PRs no sino, pelo substituto do `gh` (consulta `MimicAvisos`). A primeira consulta de
// uma conta é linha de base (nenhum aviso, a frase na lista); um pedido de review novo de um repositório sem projeto aberto vai
// a "Outros repositórios (<login>)"; reabrir não duplica; título, revisor e comentário nunca chegam à lista, ao disco nem ao log.

const LOGIN = 'ana-teste';
const CANARIOS = { titulo: 'CANARIO7TITULO', revisor: 'canario7revisor', comentario: 'CANARIO7COMENTARIO' };
const geral = (perfil: string | null = null) => ({ id: 'w1', nome: 'Trabalho', icone: 'pasta', cor: 'c1', tema: 'padrao', perfil });

async function semCanarios(mimic: MimicAberto, pastaDados: string): Promise<void> {
  const tela = await mimic.janela.evaluate(() => document.body.innerText);
  expect(existsSync(join(pastaDados, 'dados', 'notificacoes.json'))).toBe(true);
  // Os dados (notificacoes.json e os demais) e o log; o resto da pasta é o perfil do Chromium.
  const disco = textoDaPasta(join(pastaDados, 'dados')) + textoDaPasta(join(pastaDados, 'logs'));
  for (const canario of Object.values(CANARIOS)) {
    expect(tela).not.toContain(canario);
    expect(disco).not.toContain(canario);
  }
  // Decisão 5: o login da conta também não vai a disco (a conta é uma chave HMAC).
  expect(disco).not.toContain(LOGIN);
}

test('CA-18.4, CA-18.5 e CA-18.7: primeira consulta sem aviso com a frase de linha de base; pedido de review novo aparece em Outros repositórios (<login>) com "Notificações, 1 não lidas"; reabrir o Mimic e consultar de novo não duplica; canários do título, do revisor e do comentário não aparecem na lista, em notificacoes.json nem no log, antes e depois de reabrir', async () => {
  test.setTimeout(150_000);
  const pastaDados = pastaTemporaria('mimic-ca184-');
  const projeto = await criarProjeto('basico');
  const pessoal = await criarPastaPessoal({ contasGh: { padrao: { login: LOGIN, logado: true, avisos: { corpo: corpoDosAvisos(LOGIN, [], CANARIOS) } } } });
  await gravarWorkspaces(pastaDados, [{ id: 'p1', nomeExibicao: 'site', cor: 'c1', pasta: projeto.pasta, workspaceId: 'w1' }], 'p1', [geral()]);
  let mimic = await abrirMimic({ pastaDados, pastaPessoal: pessoal });
  try {
    await esperarPronto(mimic.janela);
    // A primeira consulta (na partida) é linha de base: nenhum aviso, a frase.
    await expect.poll(() => consultasDeAvisos(pessoal.raiz).length, { timeout: 30_000 }).toBeGreaterThanOrEqual(1);
    await sino(mimic.janela).click();
    const lista = listaDoSino(mimic.janela);
    await expect(lista.getByText(new RegExp(`^Avisos anteriores a \\d{2}/\\d{2}/\\d{4} \\d{2}:\\d{2} de ${LOGIN} foram marcados como vistos$`))).toBeVisible();
    await expect(lista.getByText('Nenhuma notificação')).toBeVisible();
    await expect(sino(mimic.janela)).toHaveAccessibleName('Notificações, 0 não lidas');
    await mimic.janela.keyboard.press('Escape');

    // Um pedido de review novo, de um repositório sem projeto aberto.
    const pedido = { dono: 'acme-ext', nome: 'lib', numero: 12, quando: new Date().toISOString(), id: 'novo1' };
    await escreverCenarioDoGh(pessoal.raiz, 'padrao', { login: LOGIN, logado: true, avisos: { corpo: corpoDosAvisos(LOGIN, [pedido], CANARIOS) } });
    await consultarAvisosAgora(mimic);
    await expect(sino(mimic.janela)).toHaveAccessibleName('Notificações, 1 não lidas');
    await expect(sino(mimic.janela)).toContainText('1');
    await sino(mimic.janela).click();
    const outros = listaDoSino(mimic.janela).getByRole('group', { name: `Outros repositórios (${LOGIN})` });
    await expect(outros.locator('[data-aviso-id]')).toHaveCount(1);
    await expect(outros.locator('[data-aviso-id]')).toContainText('Pedido de review');
    await expect(outros.locator('[data-aviso-id]')).toContainText('acme-ext/lib · PR #12');
    await expect(outros.locator('[data-aviso-id]')).toContainText('agora');
    await semCanarios(mimic, pastaDados);
    await mimic.fechar();

    // Reaberto: a consulta da partida e mais uma não duplicam o aviso.
    const antes = consultasDeAvisos(pessoal.raiz).length;
    mimic = await abrirMimic({ pastaDados, pastaPessoal: pessoal });
    await esperarPronto(mimic.janela);
    await expect.poll(() => consultasDeAvisos(pessoal.raiz).length, { timeout: 30_000 }).toBeGreaterThan(antes);
    await consultarAvisosAgora(mimic);
    await expect(sino(mimic.janela)).toHaveAccessibleName('Notificações, 1 não lidas');
    await sino(mimic.janela).click();
    await expect(avisosDaLista(mimic.janela)).toHaveCount(1);
    await expect(listaDoSino(mimic.janela).getByRole('group', { name: `Outros repositórios (${LOGIN})` })).toBeVisible();
    await semCanarios(mimic, pastaDados);
  } finally {
    await mimic.fechar();
    await projeto.limpar();
    await rm(pessoal.raiz, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    await rm(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('CA-18.8: clicar no aviso de PR ativa o projeto do repositório e abre o painel na aba PR', async () => {
  test.setTimeout(120_000);
  const pastaDados = pastaTemporaria('mimic-ca188-');
  const basico = await criarProjeto('basico');
  const pessoal = await criarPastaPessoal({ contasGh: { padrao: { login: LOGIN, logado: true, avisos: { corpo: corpoDosAvisos(LOGIN, []) } } } });
  const repo = join(pastaTemporaria('mimic-ca188-repo-'), 'app');
  await criarRepositorio(repo, pessoal.env, { origin: 'https://github.com/acme/app.git' });
  await gravarWorkspaces(
    pastaDados,
    [
      { id: 'p1', nomeExibicao: 'site', cor: 'c1', pasta: basico.pasta, workspaceId: 'w1' },
      { id: 'p2', nomeExibicao: 'app', cor: 'c2', pasta: repo, workspaceId: 'w1' },
    ],
    'p1',
    [geral()],
  );
  const mimic = await abrirMimic({ pastaDados, pastaPessoal: pessoal });
  try {
    const { janela } = mimic;
    await esperarPronto(janela);
    await expect.poll(() => consultasDeAvisos(pessoal.raiz).length, { timeout: 30_000 }).toBeGreaterThanOrEqual(1);
    await expect.poll(async () => (await visaoDoSino(janela)).linhasDeBase.length).toBe(1);
    await escreverCenarioDoGh(pessoal.raiz, 'padrao', { login: LOGIN, logado: true, avisos: { corpo: corpoDosAvisos(LOGIN, [{ dono: 'acme', nome: 'app', numero: 7, quando: new Date().toISOString(), id: 'app7' }]) } });
    await consultarAvisosAgora(mimic);
    await expect(sino(janela)).toHaveAccessibleName('Notificações, 1 não lidas');
    await sino(janela).click();
    // O aviso cai no grupo do workspace, com o nome do projeto.
    const doWorkspace = listaDoSino(janela).getByRole('group', { name: 'Trabalho' });
    await expect(doWorkspace.locator('[data-aviso-id]')).toContainText('app · PR #7');
    await doWorkspace.locator('[data-aviso-id]').click();
    await expect(listaDoSino(janela)).toHaveCount(0);
    await expect.poll(async () => {
      const r = await janela.evaluate(() => window.mimic.projetos.listar({}));
      return r.ok ? r.valor.ativoId : null;
    }).toBe('p2');
    await expect(janela.locator('aside[data-regiao="painel-de-contexto"]')).toHaveAttribute('data-aba', 'pr');
    await expect(sino(janela)).toHaveAccessibleName('Notificações, 0 não lidas');
  } finally {
    await mimic.fechar();
    await basico.limpar();
    await rm(pessoal.raiz, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    await rm(repo, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    await rm(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

test('CA-18.10: dois workspaces com perfis de pastas diferentes: o registro do substituto tem uma consulta MimicAvisos por pasta a cada consultarAvisosAgora', async () => {
  test.setTimeout(120_000);
  const pastaDados = pastaTemporaria('mimic-ca1810-');
  const projetos: ProjetoDeTeste[] = [await criarProjeto('basico'), await criarProjeto('basico')];
  const perfis = ['[perfil "a"]', '\temail = a@exemplo.invalid', '\tghdir = ~/.config/gh-a', '[perfil "b"]', '\temail = b@exemplo.invalid', '\tghdir = ~/.config/gh-b', ''].join('\n');
  const pessoal = await criarPastaPessoal({
    perfis,
    contasGh: {
      a: { login: 'conta-a', logado: true, avisos: { corpo: corpoDosAvisos('conta-a', []) } },
      b: { login: 'conta-b', logado: true, avisos: { corpo: corpoDosAvisos('conta-b', []) } },
    },
  });
  await gravarWorkspaces(
    pastaDados,
    [
      { id: 'p1', nomeExibicao: 'um', cor: 'c1', pasta: projetos[0]!.pasta, workspaceId: 'wa' },
      { id: 'p2', nomeExibicao: 'dois', cor: 'c2', pasta: projetos[1]!.pasta, workspaceId: 'wb' },
    ],
    'p1',
    [
      { ...geral('a'), id: 'wa', nome: 'A' },
      { ...geral('b'), id: 'wb', nome: 'B', cor: 'c2' },
    ],
  );
  const mimic = await abrirMimic({ pastaDados, pastaPessoal: pessoal });
  try {
    await esperarPronto(mimic.janela);
    const pastaA = pastaDoGh(pessoal.raiz, 'a').toLowerCase();
    const pastaB = pastaDoGh(pessoal.raiz, 'b').toLowerCase();
    const contar = (): { a: number; b: number } => {
      const lista = consultasDeAvisos(pessoal.raiz).map((p) => (p ?? '').replace(/[\\/]+$/, '').toLowerCase());
      return { a: lista.filter((p) => p === pastaA).length, b: lista.filter((p) => p === pastaB).length };
    };
    // A primeira conta é consultada na partida (a segunda, escalonada no ciclo); espera a resposta dela.
    await expect.poll(() => contar().a, { timeout: 30_000 }).toBe(1);
    await expect.poll(async () => (await visaoDoSino(mimic.janela)).linhasDeBase.map((l) => l.login)).toEqual(['conta-a']);
    const inicio = contar();
    await consultarAvisosAgora(mimic);
    expect(contar()).toEqual({ a: inicio.a + 1, b: inicio.b + 1 });
    await consultarAvisosAgora(mimic);
    expect(contar()).toEqual({ a: inicio.a + 2, b: inicio.b + 2 });
  } finally {
    await mimic.fechar();
    for (const p of projetos) await p.limpar();
    await rm(pessoal.raiz, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    await rm(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
