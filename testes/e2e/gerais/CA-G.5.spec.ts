import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { algumaEscutaNaPorta } from '../../apoio/portas';
import { eventosDoLog, iniciarSegundaInstancia, portaApareceuAteSair, portaLivre } from '../../apoio/segunda-instancia';

const hash = (arquivo: string) => createHash('sha256').update(readFileSync(arquivo)).digest('hex');

async function estadoDasJanelas(mimic: Awaited<ReturnType<typeof abrirMimic>>) {
  return mimic.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().map((j) => ({ minimizada: j.isMinimized(), visivel: j.isVisible() })));
}

async function minimizar(mimic: Awaited<ReturnType<typeof abrirMimic>>) {
  await expect.poll(async () => (await estadoDasJanelas(mimic))[0]?.visivel).toBe(true);
  await expect
    .poll(async () => {
      await mimic.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.minimize());
      return (await estadoDasJanelas(mimic))[0]?.minimizada;
    })
    .toBe(true);
}

// Abre o Mimic com um projetos.json conhecido e reserva uma porta livre para o pedido de depuração da segunda instância.
async function abrirComProjetos() {
  const execucao = process.env.MIMIC_EXECUCAO_TESTE ?? `avulsa-${process.pid}`;
  const pastaDados = mkdtempSync(join(tmpdir(), `mimic-teste-${execucao}-`));
  mkdirSync(join(pastaDados, 'dados'), { recursive: true });
  const projetos = join(pastaDados, 'dados', 'projetos.json');
  writeFileSync(projetos, `${JSON.stringify({ versaoEsquema: 1, projetoAtivoId: null, projetos: [] }, null, 2)}\n`);
  const mimic = await abrirMimic({ pastaDados });
  const porta = await portaLivre();
  return { mimic, pastaDados, projetos, porta };
}

test('CA-G.5: a segunda instância sai, ignora os argumentos e a janela existente é restaurada', async () => {
  const { mimic, pastaDados, projetos, porta } = await abrirComProjetos();
  try {
    const antes = hash(projetos);
    await minimizar(mimic);

    const segunda = await iniciarSegundaInstancia(mimic, ['C:\\Windows', `--remote-debugging-port=${porta}`]);
    // Enquanto a segunda vive, amostra a porta pedida: ela nunca pode estar em escuta.
    const portaApareceu = await portaApareceuAteSair(segunda, porta);
    expect(await segunda.saiu).toBe(0);
    expect(portaApareceu).toBe(false);
    expect(algumaEscutaNaPorta(porta)).toBe(false);

    // Continua havendo uma janela só, restaurada, e o pedido de foco foi registrado.
    await expect.poll(async () => (await estadoDasJanelas(mimic))[0]?.minimizada).toBe(false);
    expect(await estadoDasJanelas(mimic)).toEqual([{ minimizada: false, visivel: true }]);
    await expect.poll(() => eventosDoLog(pastaDados, 'instancia.foco_pedido').length).toBe(1);

    // Nenhum projeto aberto: o arquivo de projetos não mudou.
    expect(hash(projetos)).toBe(antes);
    expect(JSON.parse(readFileSync(projetos, 'utf8'))).toMatchObject({ projetos: [] });
  } finally {
    await mimic.fechar();
    rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});

// O foco real depende de o Windows permitir que um processo em segundo plano tome o primeiro plano: não é garantido em toda sessão.
test('CA-G.5 [depende-da-maquina]: a janela restaurada recebe o foco do sistema', async () => {
  const { mimic, pastaDados, porta } = await abrirComProjetos();
  try {
    await minimizar(mimic);
    const segunda = await iniciarSegundaInstancia(mimic, ['C:\\Windows', `--remote-debugging-port=${porta}`]);
    await segunda.saiu;
    await expect.poll(() => mimic.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.isFocused())).toBe(true);
  } finally {
    await mimic.fechar();
    rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
