import { rm } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { abrirMimic } from '../apoio/abrir-mimic';
import { criarDadosDoMimic } from '../apoio/dados-do-mimic';
import { entradaDoSistema, exigirEntradaRealLiberada } from '../apoio/entrada-do-sistema';
import { botoesDeWorkspace } from '../apoio/projetos-na-interface';
import { pastaTemporaria } from '../apoio/temporaria';

// Plano 03, tarefa 11, passo 2 (auditoria I11; grupo entrada-real: só no verificar:entrega, máquina ociosa, um teste por
// vez). AltGr de verdade por SendInput, com o layout ABNT2 (00010416) instalado na sessão de teste: no Windows o AltGr
// chega à página como Ctrl+Alt, e Ctrl+2 é atalho de workspace (R-17.1, CA-17.8; antes de F-17, de projeto); AltGr+2 ("²" no
// ABNT2) não pode trocar de workspace (R-06.7). Plano 18a, tarefa 11: reescrito para a coluna de workspaces.
// Antes da entrada, o apoio confere que a janela do Mimic está em primeiro plano e sob o ponto; senão lança sem teclar.

// Sem MIMIC_ENTRADA_REAL=1 o grupo falha antes de abrir o Mimic (trava redundante com a do playwright.config.ts).
test.beforeAll(() => exigirEntradaRealLiberada());

test('CA-17.8: AltGr+2 produz ² e não troca', async () => {
  const pastaDados = pastaTemporaria('mimic-altgr-');
  // Cinco workspaces (o primeiro, Trabalho, com o projeto ativo p1): Ctrl+2 seria o workspace Free.
  const { pastas } = await criarDadosDoMimic('5-workspaces', pastaDados);
  const mimic = await abrirMimic({ pastaDados });
  const { janela } = mimic;
  try {
    const icones = botoesDeWorkspace(janela);
    await expect(icones).toHaveCount(5);
    await expect(icones.nth(0)).toHaveAttribute('aria-current', 'true');

    await mimic.app.evaluate(({ BrowserWindow }) => {
      const j = BrowserWindow.getAllWindows()[0]!;
      if (j.isMaximized()) j.unmaximize();
      j.setBounds({ x: 120, y: 80, width: 1100, height: 700 });
    });
    const entrada = entradaDoSistema(mimic.app);
    await entrada.trazerParaFrente();
    await icones.nth(0).focus();
    await expect(icones.nth(0)).toBeFocused();

    // Registra as teclas que chegam à página, para provar que a entrada real aconteceu (sem isso o teste passaria vazio).
    await janela.evaluate(() => {
      const teclas: Array<{ code: string; key: string; ctrl: boolean; alt: boolean; altGraph: boolean }> = [];
      (window as unknown as { __teclas: typeof teclas }).__teclas = teclas;
      window.addEventListener('keydown', (e) => teclas.push({ code: e.code, key: e.key, ctrl: e.ctrlKey, alt: e.altKey, altGraph: e.getModifierState('AltGraph') }), true);
    });

    const caixa = (await icones.nth(0).boundingBox())!;
    const layouts = await entrada.altGrTecla({ x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2 });
    expect(layouts.layoutAtivo).toBe(layouts.layoutPedido);
    // O layout da sessão voltou ao de antes (o apoio já lança se não voltou; aqui fica registrado no resultado).
    expect(layouts.layoutDepois).toBe(layouts.layoutAnterior);

    const teclas = await janela.evaluate(() => (window as unknown as { __teclas: Array<{ code: string; key: string; ctrl: boolean; alt: boolean; altGraph: boolean }> }).__teclas);
    const digito = teclas.find((t) => t.code === 'Digit2');
    expect(digito, JSON.stringify(teclas)).toBeDefined();
    // ABNT2: AltGr+2 produz "²", com AltGr presente (Ctrl+Alt ou AltGraph, conforme o Chromium entrega).
    expect(digito!.key).toBe('²');
    expect(digito!.altGraph || (digito!.ctrl && digito!.alt)).toBe(true);

    // Nenhuma troca: nem na tela nem no principal (o workspace e o projeto ativos continuam).
    await expect(icones.nth(0)).toHaveAttribute('aria-current', 'true');
    await expect(icones.nth(1)).not.toHaveAttribute('aria-current', 'true');
    const visao = await janela.evaluate(() => window.mimic.projetos.listar({}));
    expect(visao.ok && [visao.valor.workspaceAtivoId, visao.valor.ativoId]).toEqual(['w1', 'p1']);
  } finally {
    await mimic.fechar();
    for (const pasta of [pastaDados, ...pastas]) await rm(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
