import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { FECHAR_PROJETO } from '../../../src/compartilhado/textos';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { abrirConfiguracoes, abrirMenu, campoDoNome, dialogoDeConfiguracoes, opcaoDeCor } from '../../apoio/configuracoes-do-projeto';
import { abrirPelaInterface, projetosDaBarra } from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';

// Plano 03, tarefa 14 (R-01.8, D-064): nome e cor ficam guardados por pasta e voltam quando a mesma pasta é aberta de novo.

test('CA-01.10: "Loja" com Menta, fechado pelo menu e aberto de novo, volta com "Loja" e Menta', async () => {
  const base = pastaTemporaria('mimic-ca0110-');
  const pasta = join(base, 'vitrine');
  mkdirSync(pasta);
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await abrirPelaInterface(mimic, pasta);
    await expect.poll(() => projetosDaBarra(janela)).toEqual([{ iniciais: '', nome: 'vitrine', cor: 'c1', ativo: true, estado: 'disponivel' }]);

    // Nome e cor pelas configurações do projeto (R-07.3): a cor vale na hora; o nome ao confirmar com Enter.
    await abrirConfiguracoes(janela, 0);
    await campoDoNome(janela).fill('Loja');
    await campoDoNome(janela).press('Enter');
    await opcaoDeCor(janela, 'Menta').click();
    await janela.keyboard.press('Escape');
    await expect(dialogoDeConfiguracoes(janela)).toHaveCount(0);
    await expect.poll(() => projetosDaBarra(janela)).toEqual([{ iniciais: '', nome: 'Loja', cor: 'c4', ativo: true, estado: 'disponivel' }]);

    // Fechar pelo menu: o workspace fica vazio (R-17.5), com "<nome> sem projetos" e o foco em "Abrir pasta…" (R-17.6). O
    // workspace foi criado com o nome da pasta ("vitrine").
    const menu = await abrirMenu(janela, 0);
    await menu.getByRole('menuitem', { name: FECHAR_PROJETO }).click();
    const vazio = janela.getByRole('main', { name: 'vitrine sem projetos' });
    await expect(vazio).toBeVisible();
    await expect(vazio.getByRole('button', { name: 'Abrir pasta…' })).toBeFocused();

    // A mesma pasta de novo ("Adicionar a" o workspace vazio, pré-selecionado): "Loja" e Menta (c4), não o nome da pasta nem a
    // primeira cor livre.
    await abrirPelaInterface(mimic, pasta);
    await expect.poll(() => projetosDaBarra(janela)).toEqual([{ iniciais: '', nome: 'Loja', cor: 'c4', ativo: true, estado: 'disponivel' }]);
    await expect(janela).toHaveTitle('Loja — Mimic Labs');
    expect(mimic.violacoesDePolitica()).toEqual([]);
  } finally {
    await mimic.fechar();
    rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
