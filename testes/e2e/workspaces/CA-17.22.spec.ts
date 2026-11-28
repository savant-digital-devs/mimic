import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { criarPastaPessoal } from '../../apoio/pasta-pessoal';
import { abrirDoPe } from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';
import { abrirPastaNoDialogo, dialogoNovoWorkspace, repositorioDaProcura, visaoNoPrincipal } from '../../apoio/workspaces-na-interface';

// Plano 18a, tarefa 13 (F-17, R-17.9, CA-17.22): o diálogo "Novo workspace". "Criar" sem nome mostra "Informe um nome para o
// workspace" e leva o foco ao campo; o 41º caractere não entra; Esc com algo alterado pergunta "Descartar o novo workspace?";
// clique duplo em "Criar" cria um workspace só; o perfil pré-selecionado (o `owner` que casa com o dono do `origin` da maioria
// dos marcados, sem distinguir caixa, também em SSH) muda ao desmarcar repositórios até ser escolhido à mão.

const PERFIS = [
  '[perfil "trabalho"]',
  '\tnome = Pessoa do Trabalho',
  '\temail = trabalho@exemplo.invalid',
  '\towner = ACME',
  '[perfil "pessoal"]',
  '\tnome = Pessoa',
  '\temail = pessoal@exemplo.invalid',
  '\towner = outra',
  '',
].join('\n');

test('CA-17.22: Criar sem nome, 41 caracteres, Esc com alteração pergunta, clique duplo cria um, pré-seleção muda até a escolha manual', async () => {
  const raiz = pastaTemporaria('mimic-novo-workspace-');
  await repositorioDaProcura(join(raiz, 'r1'), 'https://github.com/acme/r1.git');
  await repositorioDaProcura(join(raiz, 'r2'), 'git@github.com:Acme/r2.git');
  await repositorioDaProcura(join(raiz, 'r3'), 'https://github.com/outra/r3.git');
  const pastaPessoal = await criarPastaPessoal({ perfis: PERFIS });
  const mimic = await abrirMimic({ pastaPessoal });
  const { janela } = mimic;
  try {
    // "+" → "Novo workspace…": o diálogo sem pasta, com o foco no nome vazio.
    await abrirDoPe(janela).click();
    await janela.getByRole('menuitem', { name: 'Novo workspace…' }).click();
    const dialogo = dialogoNovoWorkspace(janela);
    await dialogo.waitFor();
    const nome = dialogo.getByRole('textbox', { name: /^Nome/ });
    await expect(nome).toBeFocused();
    await expect(nome).toHaveValue('');

    // Criar sem nome: a mensagem, o foco no campo, nada criado.
    await dialogo.getByRole('button', { name: 'Criar' }).click();
    await expect(dialogo.getByText('Informe um nome para o workspace')).toBeVisible();
    await expect(nome).toBeFocused();
    expect((await visaoNoPrincipal(janela)).workspaces).toEqual([]);

    // 41 caracteres: o 41º não entra.
    await nome.fill('a'.repeat(41));
    await expect(nome).toHaveValue('a'.repeat(40));

    // Esc com algo alterado pergunta; "Cancelar" volta ao diálogo como estava; "Descartar" fecha sem criar.
    await janela.keyboard.press('Escape');
    const pergunta = janela.getByRole('dialog', { name: 'Descartar o novo workspace?' });
    await expect(pergunta).toBeVisible();
    await pergunta.getByRole('button', { name: 'Cancelar' }).click();
    await expect(pergunta).toHaveCount(0);
    await expect(nome).toHaveValue('a'.repeat(40));
    await janela.keyboard.press('Escape');
    await pergunta.getByRole('button', { name: 'Descartar' }).click();
    await expect(dialogo).toHaveCount(0);
    expect((await visaoNoPrincipal(janela)).workspaces).toEqual([]);

    // Clique duplo em "Criar": um workspace só.
    await abrirDoPe(janela).click();
    await janela.getByRole('menuitem', { name: 'Novo workspace…' }).click();
    await dialogo.waitFor();
    await nome.fill('Labs');
    await dialogo.getByRole('button', { name: 'Criar' }).dblclick();
    await expect(dialogo).toHaveCount(0);
    await expect.poll(async () => (await visaoNoPrincipal(janela)).workspaces.map((w) => w.nome)).toEqual(['Labs']);

    // Pré-seleção pela procura: acme (HTTPS e SSH com outra caixa) é a maioria → trabalho.
    const comPasta = await abrirPastaNoDialogo(janela, raiz);
    const perfil = comPasta.getByRole('combobox', { name: 'Perfil do git' });
    await expect(comPasta.getByRole('checkbox')).toHaveCount(3);
    await expect(perfil).toHaveValue('trabalho');
    await expect(comPasta.getByText(`Nome e e-mail dos commits e conta do gh, lidos de ${join(pastaPessoal.raiz, 'perfis.conf')}`)).toBeVisible();
    // Desmarcar r1: empate (acme 1, outra 1) → Nenhum; desmarcar r2: outra → pessoal.
    await comPasta.getByRole('checkbox', { name: 'r1' }).uncheck();
    await expect(perfil).toHaveValue('');
    await comPasta.getByRole('checkbox', { name: 'r2' }).uncheck();
    await expect(perfil).toHaveValue('pessoal');
    // Escolhido à mão, não muda mais.
    await perfil.selectOption({ label: 'Nenhum' });
    await comPasta.getByRole('checkbox', { name: 'r1' }).check();
    await comPasta.getByRole('checkbox', { name: 'r2' }).check();
    await expect(perfil).toHaveValue('');
    await janela.keyboard.press('Escape');
    await janela.getByRole('dialog', { name: 'Descartar o novo workspace?' }).getByRole('button', { name: 'Descartar' }).click();
    await expect(comPasta).toHaveCount(0);
    expect((await visaoNoPrincipal(janela)).workspaces.map((w) => w.nome)).toEqual(['Labs']);
  } finally {
    await mimic.fechar();
    await rm(pastaPessoal.raiz, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    await rm(raiz, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
