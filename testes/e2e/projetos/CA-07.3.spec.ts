import { expect, test } from '@playwright/test';
import { NOME_OBRIGATORIO } from '../../../src/compartilhado/textos';
import { barraDeTitulo } from '../../apoio/barra-de-titulo';
import { seletorDeProjetos } from '../../apoio/projetos-na-interface';
import { abrirComProjetos, abrirConfiguracoes, campoDoNome, colar, contadorDoNome, erroDoNome, nomeNoPrincipal, projetosNoDisco } from '../../apoio/configuracoes-do-projeto';

// Plano 03, tarefa 13 (F-07, R-07.3, D-109): nome vazio e nome acima de 40 caracteres visíveis.

test('CA-07.3: apagar o nome e sair do campo mostra "Informe um nome para o projeto", devolve o foco ao campo e mantém o nome anterior', async () => {
  const aberto = await abrirComProjetos([{ nome: 'Loja', cor: 'c1' }]);
  try {
    const { janela } = aberto;
    await abrirConfiguracoes(janela, 0);
    const campo = campoDoNome(janela);
    await campo.fill('');
    await janela.keyboard.press('Tab');

    await expect(erroDoNome(janela)).toHaveText(NOME_OBRIGATORIO);
    await expect(campo).toBeFocused();
    await expect(campo).toHaveAttribute('aria-invalid', 'true');
    await expect(campo).toHaveAccessibleDescription(new RegExp(NOME_OBRIGATORIO));
    // O campo mantém o digitado (vazio) e o nome anterior continua em uso: na barra de título, no seletor de projetos (R-17.4),
    // no principal e no disco.
    await expect(campo).toHaveValue('');
    await expect(barraDeTitulo(janela).locator('[data-parte="projeto"]')).toHaveText('Loja');
    await expect(seletorDeProjetos(janela)).toContainText('Loja');
    expect(await nomeNoPrincipal(janela)).toBe('Loja');
    await janela.waitForTimeout(1_000);
    expect((await projetosNoDisco(aberto.pastaDados))[0]?.nomeExibicao).toBe('Loja');
  } finally {
    await aberto.limpar();
  }
});

test('CA-07.3: o 41º caractere não entra, digitado ou colado, e o contador fica em 40/40', async () => {
  const aberto = await abrirComProjetos([{ nome: 'Loja', cor: 'c1' }]);
  try {
    const { janela } = aberto;
    await abrirConfiguracoes(janela, 0);
    const campo = campoDoNome(janela);

    // Digitado: tecla por tecla, 41 vezes.
    await campo.fill('');
    await campo.pressSequentially('b'.repeat(41));
    await expect(campo).toHaveValue('b'.repeat(40));
    await expect(contadorDoNome(janela)).toHaveText('40/40');

    // Colado: 41 de uma vez num campo vazio.
    await campo.fill('');
    await colar(janela, 'c'.repeat(41));
    await expect(campo).toHaveValue('c'.repeat(40));
    await expect(contadorDoNome(janela)).toHaveText('40/40');

    // Confirmado, o nome gravado é o de 40.
    await campo.press('Enter');
    await expect.poll(() => nomeNoPrincipal(janela)).toBe('c'.repeat(40));
  } finally {
    await aberto.limpar();
  }
});
