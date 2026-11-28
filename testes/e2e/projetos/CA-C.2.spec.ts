import { execFileSync } from 'node:child_process';
import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { motivoDe } from '../../../src/compartilhado/erros';
import { pastaIndisponivel, semLeitura } from '../../../src/compartilhado/textos';
import { abrirMimic } from '../../apoio/abrir-mimic';
import {
  areaDoIndisponivel,
  botaoDoIndisponivel,
  gravarProjetos,
  quantosProjetosAbertos,
  itensDaArvore,
  projetoNoPrincipal,
  projetosDaBarra,
  telaInicial,
  abrirPelaInterface,
} from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';

// Plano 03, tarefa 14 (R-01.11, F-01 "Erros"; auditoria I18): cláusulas de CA-C.2 testadas antes de a fatia 08 fechar o
// critério (o "Remover da lista" com abas e terminais do projeto passa por F-14 lá).

const ICACLS = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'icacls.exe');
const WHOAMI = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'whoami.exe');

function sidAtual(): string {
  const linha = execFileSync(WHOAMI, ['/user', '/fo', 'csv', '/nh'], { encoding: 'utf8', windowsHide: true }).trim();
  const sid = linha.split(',').at(-1)?.replace(/"/g, '');
  if (!sid?.startsWith('S-')) throw new Error('SID do usuário não encontrado');
  return sid;
}

/** Mimic com "Loja" (Menta) gravado numa pasta que some com o Mimic fechado; ele parte indisponível e ativo. */
async function comLojaIndisponivel() {
  const pastaDados = pastaTemporaria('mimic-cac2-');
  const base = pastaTemporaria('mimic-cac2-pastas-');
  const pasta = join(base, 'loja');
  const escondida = join(base, 'loja-fora');
  mkdirSync(pasta);
  writeFileSync(join(pasta, 'leia-me.txt'), 'loja\n');
  await gravarProjetos(pastaDados, [{ id: 'p1', nomeExibicao: 'Loja', cor: 'c4', pasta }], 'p1');
  renameSync(pasta, escondida);
  const mimic = await abrirMimic({ pastaDados });
  await expect(areaDoIndisponivel(mimic.janela).getByRole('heading', { level: 1 })).toHaveText(pastaIndisponivel(pasta, motivoDe('NAO_ENCONTRADO')));
  return {
    mimic,
    pasta,
    /** Devolve a pasta ao lugar (com o Mimic aberto). */
    devolver: () => renameSync(escondida, pasta),
    async limpar() {
      await mimic.fechar();
      for (const p of [pastaDados, base]) rmSync(p, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
}

test('CA-C.2: com a pasta de volta, "Tentar de novo" torna o projeto disponível', async () => {
  const caso = await comLojaIndisponivel();
  const { janela } = caso.mimic;
  try {
    // Sem a pasta, "Tentar de novo" verifica de novo e o projeto continua indisponível (nunca é removido sozinho).
    await botaoDoIndisponivel(janela, 'tentar').click();
    await expect.poll(async () => (await projetoNoPrincipal(janela, 'p1'))?.estado).toBe('indisponivel');
    await expect(areaDoIndisponivel(janela)).toBeVisible();

    caso.devolver();
    await botaoDoIndisponivel(janela, 'tentar').click();
    await expect.poll(async () => (await projetoNoPrincipal(janela, 'p1'))?.estado).toBe('disponivel');
    await expect.poll(() => projetosDaBarra(janela)).toEqual([{ iniciais: '', nome: 'Loja', cor: 'c4', ativo: true, estado: 'disponivel' }]);
    await expect(areaDoIndisponivel(janela)).toHaveCount(0);
    await expect(itensDaArvore(janela)).toHaveText(['leia-me.txt']);
    await expect(janela.getByRole('alert')).toHaveCount(0);
  } finally {
    await caso.limpar();
  }
});

test('CA-C.2: "Remover da lista" tira o projeto e, ao abrir a mesma pasta, volta o mesmo nome e a mesma cor', async () => {
  const caso = await comLojaIndisponivel();
  const { janela } = caso.mimic;
  try {
    await botaoDoIndisponivel(janela, 'remover').click();
    await expect.poll(() => quantosProjetosAbertos(janela)).toBe(0);
    // O único projeto saiu: o workspace dele ("Geral") fica vazio (R-17.5), com o foco em "Abrir pasta…" (R-17.6).
    const vazio = janela.getByRole('main', { name: 'Geral sem projetos' });
    await expect(vazio).toBeVisible();
    await expect(telaInicial(janela)).toHaveCount(0);
    await expect(vazio.getByRole('button', { name: 'Abrir pasta…' })).toBeFocused();

    // A pasta volta e é aberta de novo: o nome e a cor guardados por pasta (R-01.7, D-064).
    caso.devolver();
    await abrirPelaInterface(caso.mimic, caso.pasta);
    await expect.poll(() => projetosDaBarra(janela)).toEqual([{ iniciais: '', nome: 'Loja', cor: 'c4', ativo: true, estado: 'disponivel' }]);
  } finally {
    await caso.limpar();
  }
});

test('CA-C.2: abrir uma pasta sem permissão de leitura mostra "Não foi possível ler <caminho>: acesso negado" e não cria projeto', async () => {
  const base = pastaTemporaria('mimic-cac2-negada-');
  const pasta = join(base, 'negada');
  mkdirSync(pasta);
  writeFileSync(join(pasta, 'dentro.txt'), 'x');
  const regra = `*${sidAtual()}`;
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    execFileSync(ICACLS, [pasta, '/deny', `${regra}:(RD)`], { windowsHide: true, stdio: 'ignore' });
    await abrirPelaInterface(mimic, pasta);
    const texto = semLeitura(pasta);
    expect(texto).toBe(`Não foi possível ler ${pasta}: acesso negado`);
    await expect(janela.getByRole('alert').filter({ hasText: texto }).locator('.aviso__texto')).toHaveText(texto);
    await expect.poll(() => quantosProjetosAbertos(janela)).toBe(0);
    await expect(telaInicial(janela)).toBeVisible();
    const visao = await janela.evaluate(() => window.mimic.projetos.listar({}));
    // F-17 (R-17.20): sem projeto aberto, nenhum workspace foi criado e nenhum está ativo.
    expect(visao).toEqual({ ok: true, valor: { projetos: [], ativoId: null, workspaces: [], workspaceAtivoId: null } });
  } finally {
    // Sem negação aplicada, /remove:d não muda nada.
    execFileSync(ICACLS, [pasta, '/remove:d', regra], { windowsHide: true, stdio: 'ignore' });
    await mimic.fechar();
    rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
