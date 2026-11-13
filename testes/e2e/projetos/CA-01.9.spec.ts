import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import {
  MOTIVO_PASTA_DE_DADOS,
  MOTIVO_RAIZ_DE_DISCO,
  motivoContemOProjeto,
  motivoDentroDoProjeto,
  recusaDePasta,
} from '../../../src/compartilhado/textos';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { estadosDaFatia } from '../../apoio/montador';
import { textoDaRecusaMontada } from '../../apoio/montagens/projetos';
import { abrirPelaInterface, projetosDaBarra, type ProjetoDaBarra } from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';

// Plano 03, tarefa 14 (R-01.4, F-01 "Erros"): pastas recusadas em "Abrir projeto". Cada recusa mostra o aviso de erro com o
// texto exato e o motivo, e a barra de projetos não muda.

interface ComProjeto {
  mimic: MimicAberto;
  base: string;
  projeto: string;
  limpar(): Promise<void>;
}

/** Mimic com o projeto "loja" (em `<base>\loja`, com a subpasta `src`) aberto pela interface. */
async function comProjetoAberto(): Promise<ComProjeto> {
  const base = pastaTemporaria('mimic-ca019-');
  const projeto = join(base, 'loja');
  mkdirSync(join(projeto, 'src'), { recursive: true });
  const mimic = await abrirMimic();
  await abrirPelaInterface(mimic, projeto);
  await expect.poll(() => projetosDaBarra(mimic.janela)).toEqual(SO_A_LOJA);
  return {
    mimic,
    base,
    projeto,
    async limpar() {
      await mimic.fechar();
      rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
}

/** Escolhe `pasta` e confere o aviso exato e que o principal não abriu nada; devolve a barra depois da tentativa. */
async function recusada(aberto: ComProjeto, pasta: string, texto: string): Promise<ProjetoDaBarra[]> {
  const { janela } = aberto.mimic;
  await abrirPelaInterface(aberto.mimic, pasta);
  await expect(janela.getByRole('alert').filter({ hasText: texto })).toHaveCount(1);
  // O texto exato, não só contido (o caminho e o motivo inteiros).
  await expect(janela.getByRole('alert').filter({ hasText: texto }).locator('.aviso__texto')).toHaveText(texto);
  const visao = await janela.evaluate(() => window.mimic.projetos.listar({}));
  expect(visao.ok && visao.valor.projetos.map((p) => p.caminho)).toEqual([aberto.projeto]);
  return projetosDaBarra(janela);
}

const SO_A_LOJA: ProjetoDaBarra[] = [{ iniciais: 'LO', nome: 'loja', cor: 'c1', ativo: true, estado: 'disponivel' }];

test('CA-01.9: a raiz de um disco é recusada com a mensagem e o motivo, e a barra não muda', async () => {
  const aberto = await comProjetoAberto();
  try {
    expect(await recusada(aberto, 'C:\\', recusaDePasta('C:\\', MOTIVO_RAIZ_DE_DISCO))).toEqual(SO_A_LOJA);
  } finally {
    await aberto.limpar();
  }
});

test('CA-01.9: uma subpasta de um projeto aberto é recusada com a mensagem e o motivo, e a barra não muda', async () => {
  const aberto = await comProjetoAberto();
  try {
    const sub = join(aberto.projeto, 'src');
    expect(await recusada(aberto, sub, recusaDePasta(sub, motivoDentroDoProjeto('loja')))).toEqual(SO_A_LOJA);
  } finally {
    await aberto.limpar();
  }
});

test('CA-01.9: a pasta-mãe de um projeto aberto é recusada com a mensagem e o motivo, e a barra não muda', async () => {
  const aberto = await comProjetoAberto();
  try {
    expect(await recusada(aberto, aberto.base, recusaDePasta(aberto.base, motivoContemOProjeto('loja')))).toEqual(SO_A_LOJA);
  } finally {
    await aberto.limpar();
  }
});

test('a pasta de dados do Mimic e uma subpasta dela são recusadas com a mensagem e o motivo, e a barra não muda (R-01.4)', async () => {
  const aberto = await comProjetoAberto();
  try {
    const { pastaDados } = aberto.mimic;
    expect(await recusada(aberto, pastaDados, recusaDePasta(pastaDados, MOTIVO_PASTA_DE_DADOS))).toEqual(SO_A_LOJA);
    const dentro = join(pastaDados, 'dados');
    expect(await recusada(aberto, dentro, recusaDePasta(dentro, MOTIVO_PASTA_DE_DADOS))).toEqual(SO_A_LOJA);
  } finally {
    await aberto.limpar();
  }
});

test('a montagem aviso-pasta-recusada desenha o aviso de recusa, também remontada', async () => {
  const [estado] = estadosDaFatia(2).filter((e) => e.nome === 'aviso-pasta-recusada');
  expect(estado?.nome).toBe('aviso-pasta-recusada');
  const mimic = await abrirMimic();
  try {
    await estado!.preparar(mimic.janela);
    await expect(mimic.janela.getByRole('alert').filter({ hasText: textoDaRecusaMontada() })).toHaveCount(1);
    // Remontar como o rastreador faz (recarga + preparar de novo): a mesma tela, um aviso e um projeto.
    await mimic.janela.reload();
    await estado!.preparar(mimic.janela);
    await expect(mimic.janela.getByRole('alert').filter({ hasText: textoDaRecusaMontada() })).toHaveCount(1);
    expect(await projetosDaBarra(mimic.janela)).toHaveLength(1);
    expect(mimic.violacoesDePolitica()).toEqual([]);
  } finally {
    await mimic.fechar();
  }
});
