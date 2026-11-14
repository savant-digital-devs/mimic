import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ARVORE_DESATUALIZADA, ATUALIZAR } from '../../../src/compartilhado/textos';
import { continuaAusente, esperarObservacao, linhaDoNome, linhaDoRelativo, projetoAtivo } from '../../apoio/arvore-na-interface';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { abrirPelaInterface, arvore, itensDaArvore, projetoNoPrincipal } from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';

// CA-02.10 (fatia 03, dívida da D-143) e D-153: com o observador substituído por um que falha (`MIMIC_TESTE_OBSERVADOR=falha`,
// só no artefato de teste), a observação fica em `falhou` e a árvore mostra a faixa "A árvore pode estar desatualizada" com
// "Atualizar". Um arquivo criado por fora não aparece sozinho; "Atualizar" relê as pastas abertas e o traz, e a faixa fica
// enquanto o observador falhar.

/** O prazo de CA-02.3 (2 s): com o observador de verdade, o arquivo já estaria na árvore. */
const PRAZO_DO_OBSERVADOR_MS = 2_000;

const faixa = (janela: Page) => arvore(janela).getByRole('status').filter({ hasText: ARVORE_DESATUALIZADA });

async function abrirComFalha(): Promise<{ pasta: string; mimic: MimicAberto; janela: Page; limpar(): Promise<void> }> {
  const base = pastaTemporaria('mimic-teste-ca-02-10-');
  const pasta = join(base, 'projeto');
  mkdirSync(join(pasta, 'docs'), { recursive: true });
  writeFileSync(join(pasta, 'a.txt'), '');
  writeFileSync(join(pasta, 'docs', 'leia.md'), '');
  const mimic = await abrirMimic({ env: { MIMIC_TESTE_OBSERVADOR: 'falha' } });
  await abrirPelaInterface(mimic, pasta);
  await expect(itensDaArvore(mimic.janela)).toHaveCount(2);
  return {
    pasta,
    mimic,
    janela: mimic.janela,
    async limpar() {
      await mimic.fechar();
      rmSync(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
}

test('CA-02.10: com o observador que falha aparece "A árvore pode estar desatualizada" com "Atualizar" e um arquivo criado por fora não aparece', async () => {
  const aberta = await abrirComFalha();
  const { janela } = aberta;
  try {
    await esperarObservacao(janela, 'falhou');
    await expect(faixa(janela)).toBeVisible();
    await expect(faixa(janela)).toContainText(ARVORE_DESATUALIZADA);
    const botao = faixa(janela).getByRole('button', { name: ATUALIZAR, exact: true });
    await expect(botao).toBeVisible();
    await expect(botao).toBeEnabled();
    // A faixa fica na árvore, não na pilha de avisos (D-153), e o projeto continua disponível.
    await expect(janela.getByRole('region', { name: 'Avisos' }).getByText(ARVORE_DESATUALIZADA)).toHaveCount(0);
    const { projetoId } = await projetoAtivo(janela);
    expect((await projetoNoPrincipal(janela, projetoId))?.estado).toBe('disponivel');

    // Criado por fora, na raiz e numa pasta aberta: nenhum dos dois aparece no prazo em que o observador o traria.
    await linhaDoNome(janela, 'docs').click();
    await expect(linhaDoRelativo(janela, 'docs\\leia.md')).toBeVisible();
    writeFileSync(join(aberta.pasta, 'novo.txt'), '');
    writeFileSync(join(aberta.pasta, 'docs', 'outro.md'), '');
    await continuaAusente(linhaDoNome(janela, 'novo.txt'), PRAZO_DO_OBSERVADOR_MS);
    await expect(linhaDoRelativo(janela, 'docs\\outro.md')).toHaveCount(0);
    await expect(itensDaArvore(janela)).toHaveCount(3);
  } finally {
    await aberta.limpar();
  }
});

test('CA-02.10: "Atualizar" faz o arquivo criado por fora aparecer e a faixa continua enquanto o observador falhar', async () => {
  const aberta = await abrirComFalha();
  const { janela } = aberta;
  try {
    await expect(faixa(janela)).toBeVisible();
    await linhaDoNome(janela, 'docs').click();
    await expect(linhaDoRelativo(janela, 'docs\\leia.md')).toBeVisible();
    writeFileSync(join(aberta.pasta, 'novo.txt'), '');
    writeFileSync(join(aberta.pasta, 'docs', 'outro.md'), '');
    rmSync(join(aberta.pasta, 'a.txt'));

    await faixa(janela).getByRole('button', { name: ATUALIZAR, exact: true }).click();
    // Relidas todas as pastas abertas: a raiz e `docs`.
    await expect(linhaDoNome(janela, 'novo.txt')).toBeVisible();
    await expect(linhaDoRelativo(janela, 'docs\\outro.md')).toBeVisible();
    await expect(linhaDoNome(janela, 'a.txt')).toHaveCount(0);
    // O observador continua falhando: "Atualizar" tentou assinar de novo e a observação voltou a `falhou`, com a faixa.
    await esperarObservacao(janela, 'falhou');
    await expect(faixa(janela)).toBeVisible();
    await expect(faixa(janela).getByRole('button', { name: ATUALIZAR, exact: true })).toBeEnabled();

    // E de novo: cada "Atualizar" corrige a árvore daquele momento.
    writeFileSync(join(aberta.pasta, 'mais.txt'), '');
    await faixa(janela).getByRole('button', { name: ATUALIZAR, exact: true }).click();
    await expect(linhaDoNome(janela, 'mais.txt')).toBeVisible();
    await expect(faixa(janela)).toBeVisible();
  } finally {
    await aberta.limpar();
  }
});
