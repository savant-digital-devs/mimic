import { expect, test, type Page } from '@playwright/test';
import { CONFIGURACOES_DO_PROJETO, NOME_OBRIGATORIO } from '../../../src/compartilhado/textos';
import { barraDeTitulo } from '../../apoio/barra-de-titulo';
import {
  abrirComProjetos,
  abrirConfiguracoes,
  campoDoNome,
  colar,
  contadorDoNome,
  dialogoDeConfiguracoes,
  erroDoNome,
  nomeNoPrincipal,
  projetosNoDisco,
  type AbertoComProjetos,
} from '../../apoio/configuracoes-do-projeto';
import { arvore, imagensEstranhas, seletorDeProjetos } from '../../apoio/projetos-na-interface';

/** O nome do projeto ativo no seletor de projetos (R-17.4; os ícones com as iniciais saíram da coluna, plano 18a, tarefa 17). */
const nomeNoSeletor = (janela: Page) => seletorDeProjetos(janela).locator('.seletor-de-projetos__nome');

// Matriz de formulários da fatia 02 (00-indice.md, "Fechamento de cada fatia", item 3; auditoria I21): o único formulário da
// fatia é o nome de exibição das configurações do projeto (R-07.3, D-109). Um teste por linha, cada um no manifesto
// (testes/criterios.json, em CA-07.3). O projeto começa como "Loja"; "sair do campo" é Tab, salvo nas linhas de clique e Esc.

const FAMILIA = '👨‍👩‍👧';
const nomeNaBarra = (janela: Page) => barraDeTitulo(janela).locator('[data-parte="projeto"]');

/** Abre o Mimic com "Loja" e as configurações dele, com o foco no campo. */
async function comConfiguracoes(): Promise<AbertoComProjetos> {
  const aberto = await abrirComProjetos([{ nome: 'Loja', cor: 'c1' }]);
  await abrirConfiguracoes(aberto.janela, 0);
  return aberto;
}

/** O nome que valeu: o mesmo na barra de título, no principal e, gravado, no disco. */
async function esperarNome(aberto: AbertoComProjetos, nome: string): Promise<void> {
  await expect(nomeNaBarra(aberto.janela)).toHaveText(nome);
  await expect.poll(() => nomeNoPrincipal(aberto.janela)).toBe(nome);
  await expect.poll(async () => (await projetosNoDisco(aberto.pastaDados))[0]?.nomeExibicao).toBe(nome);
}

/** Erro de nome vazio na tela, foco de volta no campo, o digitado mantido e "Loja" continuando em uso. */
async function esperarErroDeVazio(aberto: AbertoComProjetos, digitado: string): Promise<void> {
  const { janela } = aberto;
  await expect(erroDoNome(janela)).toHaveText(NOME_OBRIGATORIO);
  await expect(campoDoNome(janela)).toBeFocused();
  await expect(campoDoNome(janela)).toHaveAttribute('aria-invalid', 'true');
  await expect(campoDoNome(janela)).toHaveValue(digitado);
  await expect(nomeNaBarra(janela)).toHaveText('Loja');
  expect(await nomeNoPrincipal(janela)).toBe('Loja');
}

test('CA-07.3: matriz de formulários — vazio: mensagem, foco no campo e nome anterior mantido', async () => {
  const aberto = await comConfiguracoes();
  try {
    await campoDoNome(aberto.janela).fill('');
    await expect(contadorDoNome(aberto.janela)).toHaveText('0/40');
    await aberto.janela.keyboard.press('Tab');
    await esperarErroDeVazio(aberto, '');
  } finally {
    await aberto.limpar();
  }
});

test('CA-07.3: matriz de formulários — só espaços: mesma mensagem, o digitado fica no campo', async () => {
  const aberto = await comConfiguracoes();
  try {
    await campoDoNome(aberto.janela).fill('   ');
    await expect(contadorDoNome(aberto.janela)).toHaveText('3/40');
    await aberto.janela.keyboard.press('Tab');
    await esperarErroDeVazio(aberto, '   ');
    // Digitar um caractere visível tira o erro na hora (validação ao vivo).
    await aberto.janela.keyboard.type('Z');
    await expect(erroDoNome(aberto.janela)).toBeHidden();
    await expect(campoDoNome(aberto.janela)).not.toHaveAttribute('aria-invalid', 'true');
  } finally {
    await aberto.limpar();
  }
});

test('CA-07.3: matriz de formulários — 1 caractere: aceito', async () => {
  const aberto = await comConfiguracoes();
  try {
    await campoDoNome(aberto.janela).fill('x');
    await expect(contadorDoNome(aberto.janela)).toHaveText('1/40');
    await aberto.janela.keyboard.press('Tab');
    await esperarNome(aberto, 'x');
    await expect(nomeNoSeletor(aberto.janela)).toHaveText('x');
    await expect(erroDoNome(aberto.janela)).toBeHidden();
  } finally {
    await aberto.limpar();
  }
});

test('CA-07.3: matriz de formulários — 40 caracteres: aceito, contador em 40/40', async () => {
  const aberto = await comConfiguracoes();
  try {
    const quarenta = 'n'.repeat(40);
    await campoDoNome(aberto.janela).fill(quarenta);
    await expect(contadorDoNome(aberto.janela)).toHaveText('40/40');
    await aberto.janela.keyboard.press('Tab');
    await esperarNome(aberto, quarenta);
  } finally {
    await aberto.limpar();
  }
});

test('CA-07.3: matriz de formulários — 41 caracteres digitados: o 41º não entra', async () => {
  const aberto = await comConfiguracoes();
  try {
    const campo = campoDoNome(aberto.janela);
    await campo.fill('n'.repeat(40));
    await campo.press('End');
    await aberto.janela.keyboard.type('m');
    await expect(campo).toHaveValue('n'.repeat(40));
    await expect(contadorDoNome(aberto.janela)).toHaveText('40/40');
    // No meio também não entra, e o cursor fica onde estava (o caractere seguinte entra ali depois de apagar um).
    await campo.press('Home');
    await campo.press('ArrowRight');
    await aberto.janela.keyboard.type('m');
    await expect(campo).toHaveValue('n'.repeat(40));
    await campo.press('Delete');
    await aberto.janela.keyboard.type('m');
    await expect(campo).toHaveValue(`nm${'n'.repeat(38)}`);
  } finally {
    await aberto.limpar();
  }
});

test('CA-07.3: matriz de formulários — colagem longa: cortada para o total ficar em 40', async () => {
  const aberto = await comConfiguracoes();
  try {
    const campo = campoDoNome(aberto.janela);
    // "Loja" (4) com o cursor no fim + 100 colados: entram 36.
    await campo.press('End');
    await colar(aberto.janela, 'p'.repeat(100));
    await expect(campo).toHaveValue(`Loja${'p'.repeat(36)}`);
    await expect(contadorDoNome(aberto.janela)).toHaveText('40/40');
    await aberto.janela.keyboard.press('Tab');
    await esperarNome(aberto, `Loja${'p'.repeat(36)}`);
  } finally {
    await aberto.limpar();
  }
});

test('CA-07.3: matriz de formulários — caractere de controle e marca de direção: saem, e o contador conta o que fica', async () => {
  const aberto = await comConfiguracoes();
  try {
    const campo = campoDoNome(aberto.janela);
    await campo.fill('');
    await colar(aberto.janela, `${FAMILIA} a‮b`);
    await expect(campo).toHaveValue(`${FAMILIA} ab`);
    await expect(contadorDoNome(aberto.janela)).toHaveText('4/40');
    // Controle no meio de uma colagem (tabulação, sino, nova linha) também sai.
    await colar(aberto.janela, 'c\t\u0007\nd');
    await expect(campo).toHaveValue(`${FAMILIA} abcd`);
    await aberto.janela.keyboard.press('Tab');
    await esperarNome(aberto, `${FAMILIA} abcd`);
  } finally {
    await aberto.limpar();
  }
});

test('CA-07.3: matriz de formulários — HTML: gravado e mostrado como texto, sem elemento novo na página', async () => {
  const aberto = await comConfiguracoes();
  let dialogos = 0;
  aberto.janela.on('dialog', (dialogo) => {
    dialogos++;
    void dialogo.dismiss();
  });
  try {
    const html = '<img src=x onerror=alert(1)>';
    await campoDoNome(aberto.janela).fill(html);
    await expect(contadorDoNome(aberto.janela)).toHaveText(`${[...new Intl.Segmenter('pt-BR', { granularity: 'grapheme' }).segment(html)].length}/40`);
    await aberto.janela.keyboard.press('Tab');
    await esperarNome(aberto, html);
    await expect(nomeNoSeletor(aberto.janela)).toHaveText(html);
    await expect(seletorDeProjetos(aberto.janela).locator('img')).toHaveCount(0);
    // Nenhuma imagem nasceu do nome: só as do próprio Mimic (os da coluna e os ícones de arquivo da árvore), nenhuma
    // com `src=x` nem `onerror`; a árvore mostra o nome no rótulo do topo como texto.
    await expect(arvore(aberto.janela).locator('.arvore__rotulo')).toHaveText(html);
    await expect(arvore(aberto.janela).locator('.arvore__rotulo *')).toHaveCount(0);
    await expect(aberto.janela.locator('img[src="x"], img[onerror]')).toHaveCount(0);
    expect(await imagensEstranhas(aberto.janela)).toEqual([]);
    expect(dialogos).toBe(0);
    expect(aberto.mimic.violacoesDePolitica()).toEqual([]);
  } finally {
    await aberto.limpar();
  }
});

test('CA-07.3: matriz de formulários — emoji composto: conta como um caractere', async () => {
  const aberto = await comConfiguracoes();
  try {
    const campo = campoDoNome(aberto.janela);
    await campo.fill(`${'e'.repeat(39)}${FAMILIA}`);
    await expect(contadorDoNome(aberto.janela)).toHaveText('40/40');
    await expect(campo).toHaveValue(`${'e'.repeat(39)}${FAMILIA}`);
    // Com 40, outra família não entra.
    await campo.press('End');
    await colar(aberto.janela, FAMILIA);
    await expect(campo).toHaveValue(`${'e'.repeat(39)}${FAMILIA}`);
    await aberto.janela.keyboard.press('Tab');
    await esperarNome(aberto, `${'e'.repeat(39)}${FAMILIA}`);
  } finally {
    await aberto.limpar();
  }
});

test('CA-07.3: matriz de formulários — forma NFD: o campo e o nome gravado ficam em NFC', async () => {
  const aberto = await comConfiguracoes();
  try {
    const campo = campoDoNome(aberto.janela);
    await campo.fill('');
    await colar(aberto.janela, 'Café');
    await expect(campo).toHaveValue('Café');
    await expect(contadorDoNome(aberto.janela)).toHaveText('4/40');
    await aberto.janela.keyboard.press('Tab');
    await esperarNome(aberto, 'Café');
    expect((await projetosNoDisco(aberto.pastaDados))[0]?.nomeExibicao).toBe('Café');
  } finally {
    await aberto.limpar();
  }
});

test('CA-07.3: matriz de formulários — Esc no meio da edição: o diálogo fecha e o nome anterior fica', async () => {
  const aberto = await comConfiguracoes();
  try {
    await campoDoNome(aberto.janela).fill('Outro nome');
    await aberto.janela.keyboard.press('Escape');
    await expect(dialogoDeConfiguracoes(aberto.janela)).toBeHidden();
    // O foco volta à origem do menu que abriu o diálogo: o seletor de projetos (R-06.9, R-17.4).
    await expect(seletorDeProjetos(aberto.janela)).toBeFocused();
    await expect(nomeNaBarra(aberto.janela)).toHaveText('Loja');
    await aberto.janela.waitForTimeout(1_000);
    expect(await nomeNoPrincipal(aberto.janela)).toBe('Loja');
    expect((await projetosNoDisco(aberto.pastaDados))[0]?.nomeExibicao).toBe('Loja');
  } finally {
    await aberto.limpar();
  }
});

test('CA-07.3: matriz de formulários — sair do campo com Tab: o nome vale e o foco vai à cor escolhida', async () => {
  const aberto = await comConfiguracoes();
  try {
    await campoDoNome(aberto.janela).fill('  Mercado  ');
    await aberto.janela.keyboard.press('Tab');
    await esperarNome(aberto, 'Mercado');
    // Espaços das pontas removidos também no campo.
    await expect(campoDoNome(aberto.janela)).toHaveValue('Mercado');
    await expect(dialogoDeConfiguracoes(aberto.janela).getByRole('radiogroup', { name: 'Cor' }).getByRole('radio', { checked: true })).toBeFocused();
  } finally {
    await aberto.limpar();
  }
});

test('CA-07.3: matriz de formulários — sair do campo com clique: o nome vale e o diálogo continua aberto', async () => {
  const aberto = await comConfiguracoes();
  try {
    await campoDoNome(aberto.janela).fill('Feira');
    // Clique no título do diálogo (fora do campo, sem outro controle).
    await dialogoDeConfiguracoes(aberto.janela).getByRole('heading', { name: CONFIGURACOES_DO_PROJETO }).click();
    await esperarNome(aberto, 'Feira');
    await expect(dialogoDeConfiguracoes(aberto.janela)).toBeVisible();
    await expect(campoDoNome(aberto.janela)).not.toBeFocused();
  } finally {
    await aberto.limpar();
  }
});
