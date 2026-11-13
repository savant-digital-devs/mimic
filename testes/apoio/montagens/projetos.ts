import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { FECHAR, motivoContemOProjeto, recusaDePasta, rotuloDoProjeto } from '../../../src/compartilhado/textos';
import { registrarEstado } from '../montador';
import { pastaTemporaria } from '../temporaria';

// Estados de tela dos fluxos de projeto (plano 03, tarefa 14). `preparar` recebe a janela de um Mimic recém-aberto (ou
// recarregado pelo rastreador, com os projetos que o principal já tem).

let base: string | undefined;
/** A pasta-mãe e o projeto "loja" dentro dela, criados uma vez por processo de teste e apagados quando ele termina. */
function pastas(): { mae: string; projeto: string } {
  if (base === undefined) {
    base = pastaTemporaria('mimic-teste-recusa-');
    const criada = base;
    process.once('exit', () => rmSync(criada, { recursive: true, force: true }));
    mkdirSync(join(base, 'loja'));
  }
  return { mae: base, projeto: join(base, 'loja') };
}

/** Texto do aviso que a montagem provoca. */
export function textoDaRecusaMontada(): string {
  return recusaDePasta(pastas().mae, motivoContemOProjeto('loja'));
}

const barra = (janela: Page) => janela.getByRole('navigation', { name: 'Projetos' });

/** O botão do pé, só quando aceita clique: com o seletor anterior ainda aberto ele fica `aria-disabled` e o clique se perde. */
const abrirLivre = (janela: Page) => barra(janela).getByRole('button', { name: 'Abrir projeto' }).and(janela.locator(':not([aria-disabled="true"])'));

async function escolherPeloPe(janela: Page, pasta: string): Promise<void> {
  await abrirLivre(janela).waitFor();
  await janela.evaluate((p) => window.mimicTeste!.sistema.proximaPasta(p), pasta);
  await abrirLivre(janela).click();
}

/**
 * Aviso de pasta recusada (R-01.4, CA-01.9): com o projeto "loja" aberto, escolher a pasta-mãe dele em "Abrir projeto" dá o
 * erro "Não é possível abrir <mãe> como projeto: contém o projeto loja", que fica até "Fechar". Remontada, a montagem fecha
 * pela tela o aviso anterior igual (erro não some sozinho) e reaproveita o projeto, para a tela ser a mesma.
 */
registrarEstado(2, 'aviso-pasta-recusada', async (janela) => {
  const { mae, projeto } = pastas();
  const texto = textoDaRecusaMontada();
  const anteriores = janela.getByRole('alert').filter({ hasText: texto });
  for (let i = 0; i < 10 && (await anteriores.count()) > 0; i++) await anteriores.first().getByRole('button', { name: FECHAR }).click();
  const icone = barra(janela).getByRole('button', { name: rotuloDoProjeto('loja', projeto), exact: true });
  if ((await icone.count()) === 0) {
    await escolherPeloPe(janela, projeto);
    await icone.waitFor();
  }
  await escolherPeloPe(janela, mae);
  await janela.getByRole('alert').filter({ hasText: texto }).waitFor();
});
