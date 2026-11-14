import { readdirSync } from 'node:fs';
import { basename } from 'node:path';
import { expect, test } from '@playwright/test';
import { iniciais } from '../../../src/compartilhado/projetos/regras';
import { montarListagem } from '../../../src/principal/arvore/listagem';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { criarProjeto } from '../../apoio/projeto-de-teste';
import { abrirDaTelaInicial, abrirPelaInterface, arvore, focoDentroDe, itensDaArvore, projetosDaBarra, telaInicial, textosDaArvoreInteira } from '../../apoio/projetos-na-interface';

// Plano 03, tarefa 14 (F-01, R-06.9): abrir a primeira pasta pela tela inicial, ponta a ponta.

/** O primeiro nível da pasta, lido do disco e ordenado pela mesma regra do principal (`montarListagem`). */
function primeiroNivel(pasta: string): string[] {
  const entradas = readdirSync(pasta, { withFileTypes: true }).map((e) => ({
    nome: e.name,
    tipo: e.isDirectory() ? ('pasta' as const) : e.isFile() ? ('arquivo' as const) : ('outro' as const),
    link: 'nao' as const,
  }));
  return montarListagem(entradas).nomes;
}

test('CA-01.1: sem projeto, a pasta escolhida em "Abrir projeto" aparece na barra como ativa e a árvore mostra o primeiro nível com o foco', async () => {
  const projeto = await criarProjeto('basico');
  const nome = basename(projeto.pasta);
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await expect(abrirDaTelaInicial(janela)).toBeFocused();
    await abrirPelaInterface(mimic, projeto.pasta);

    // Na barra, sozinho e ativo, com a primeira cor da paleta (R-01.6) e as iniciais do nome da pasta (R-01.5).
    await expect.poll(() => projetosDaBarra(janela)).toEqual([{ iniciais: iniciais(nome), nome, cor: 'c1', ativo: true, estado: 'disponivel' }]);
    await expect(telaInicial(janela)).toHaveCount(0);

    // A árvore mostra o primeiro nível, com os nomes do disco, e tem o foco (R-06.9: abrir projeto foca a árvore). A lista é
    // virtualizada (D-146): a primeira linha aparece e a lista inteira é lida rolando.
    await expect(itensDaArvore(janela).first()).toBeVisible();
    expect(await textosDaArvoreInteira(janela)).toEqual(primeiroNivel(projeto.pasta));
    await expect.poll(() => focoDentroDe(arvore(janela))).toBe(true);
    await expect(janela.getByRole('alert')).toHaveCount(0);
    expect(mimic.violacoesDePolitica()).toEqual([]);
  } finally {
    await mimic.fechar();
    await projeto.limpar();
  }
});
