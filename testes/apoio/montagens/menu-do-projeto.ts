import type { Page } from '@playwright/test';
import { abrirConfiguracoes, abrirMenu, campoDoNome, erroDoNome } from '../configuracoes-do-projeto';
import { registrarEstado } from '../montador';
import { seletorDeProjetos } from '../projetos-na-interface';
import { abrirProjetosPelaBarra } from './barra-de-projetos';

// Estados de tela do menu e das configurações do projeto (plano 03, tarefa 13). `preparar` recebe a janela de um Mimic
// recém-aberto ou recarregado (o rastreador remonta pela recarga, D-128): o projeto aberto por uma montagem anterior no
// mesmo Mimic continua lá e é reaproveitado, para a tela remontar igual.

/** Um projeto no seletor: o que já está aberto, ou um novo por "Abrir pasta…". */
async function umProjeto(janela: Page): Promise<void> {
  await seletorDeProjetos(janela).or(janela.locator('main[aria-label="Tela inicial"]')).first().waitFor();
  if ((await seletorDeProjetos(janela).count()) === 0) await abrirProjetosPelaBarra(janela, 1);
}

/** O menu do projeto aberto pelo botão direito no primeiro ícone, com o foco no primeiro item (R-07.2). */
registrarEstado(2, 'menu-do-projeto', async (janela) => {
  await umProjeto(janela);
  await abrirMenu(janela, 0, 'botao-direito');
});

/** O diálogo de configurações do projeto, com o foco no campo do nome (R-07.3). */
registrarEstado(2, 'configuracoes-do-projeto', async (janela) => {
  await umProjeto(janela);
  await abrirConfiguracoes(janela, 0);
});

/** Nome apagado e campo deixado com Tab: "Informe um nome para o projeto" e o foco de volta no campo. */
registrarEstado(2, 'configuracoes-nome-vazio', async (janela) => {
  await umProjeto(janela);
  await abrirConfiguracoes(janela, 0);
  await campoDoNome(janela).fill('');
  await janela.keyboard.press('Tab');
  await erroDoNome(janela).filter({ hasText: /\S/ }).waitFor();
});
