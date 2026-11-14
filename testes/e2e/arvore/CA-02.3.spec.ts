import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ALTURA_DA_LINHA } from '../../../src/interface/arvore/virtualizacao';
import {
  contarLeituras,
  esperarObservacao,
  emAspasDoPwsh,
  linhaDoNome,
  linhaDoRelativo,
  listaDaArvore,
  quandoNoDisco,
  rodarNoTerminal,
  rolagemDaLista,
  rolarPara,
} from '../../apoio/arvore-na-interface';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { criarProjeto, type ProjetoDeTeste } from '../../apoio/projeto-de-teste';
import { abrirPelaInterface, itensDaArvore } from '../../apoio/projetos-na-interface';

// CA-02.3 (fatia 03, dívida da D-143) e R-02.4: o disco muda numa pasta aberta e a árvore reflete em até 2 s (D-144: observação
// recursiva no principal, pastas sujas em lotes de 150 ms), sem mover a rolagem nem o foco; pasta fechada não é lida; `.git`
// nunca aparece. O projeto "básico" ganha `sub` com 120 arquivos, para a árvore rolar.

/** CA-02.3: até 2 s entre a mudança no disco e a árvore. Não se afrouxa. */
const PRAZO_MS = 2_000;
const nomeDoArquivo = (i: number) => `arquivo${String(i).padStart(3, '0')}.txt`;

async function abrirComSub(): Promise<{ projeto: ProjetoDeTeste; mimic: MimicAberto; janela: Page; sub: string }> {
  const projeto = await criarProjeto('basico');
  const sub = join(projeto.pasta, 'sub');
  mkdirSync(sub);
  for (let i = 0; i < 120; i++) writeFileSync(join(sub, nomeDoArquivo(i)), '');
  const mimic = await abrirMimic();
  await abrirPelaInterface(mimic, projeto.pasta);
  await expect(itensDaArvore(mimic.janela).first()).toBeVisible();
  const linha = linhaDoNome(mimic.janela, 'sub');
  await linha.click();
  await expect(linhaDoRelativo(mimic.janela, `sub\\${nomeDoArquivo(0)}`)).toBeVisible();
  // A observação ligada antes das mudanças (a medição de 2 s parte dela pronta).
  await esperarObservacao(mimic.janela, 'ativa');
  return { projeto, mimic, janela: mimic.janela, sub };
}

/** Quanto tempo a árvore levou, desde `inicio` (o instante em que a mudança foi vista no disco), para cumprir `chegou`. */
async function medir(inicio: number, chegou: () => Promise<void>): Promise<number> {
  await chegou();
  return Date.now() - inicio;
}

test('CA-02.3: @tempo criar, apagar e renomear um arquivo pelo terminal numa pasta aberta aparece na árvore em até 2 s', async () => {
  const { projeto, mimic, janela, sub } = await abrirComSub();
  try {
    const novo = join(sub, 'a-novo.txt');
    const renomeado = join(sub, 'a-renomeado.txt');
    // Nomes que caem no topo de `sub` (antes de `arquivo000`), dentro da área desenhada pela virtualização.
    const linhaNova = linhaDoRelativo(janela, 'sub\\a-novo.txt');
    const linhaRenomeada = linhaDoRelativo(janela, 'sub\\a-renomeado.txt');
    const tempos: Record<string, number> = {};

    await rodarNoTerminal(janela, `New-Item -ItemType File -Path ${emAspasDoPwsh(novo)} | Out-Null`);
    tempos['criar'] = await medir(await quandoNoDisco(() => existsSync(novo)), () => expect(linhaNova).toHaveCount(1, { timeout: PRAZO_MS }));

    await rodarNoTerminal(janela, `Rename-Item -LiteralPath ${emAspasDoPwsh(novo)} -NewName 'a-renomeado.txt'`);
    tempos['renomear'] = await medir(await quandoNoDisco(() => existsSync(renomeado) && !existsSync(novo)), async () => {
      await expect(linhaRenomeada).toHaveCount(1, { timeout: PRAZO_MS });
      await expect(linhaNova).toHaveCount(0, { timeout: PRAZO_MS });
    });

    await rodarNoTerminal(janela, `Remove-Item -LiteralPath ${emAspasDoPwsh(renomeado)}`);
    tempos['apagar'] = await medir(await quandoNoDisco(() => !existsSync(renomeado)), () => expect(linhaRenomeada).toHaveCount(0, { timeout: PRAZO_MS }));

    console.log(`CA-02.3 ${JSON.stringify(tempos)}`);
    for (const [mudanca, ms] of Object.entries(tempos)) expect(ms, `${mudanca}: da mudança no disco à árvore (ms)`).toBeLessThanOrEqual(PRAZO_MS);
    // A posição entre irmãos acompanha: de novo os 120.
    await expect(linhaDoRelativo(janela, `sub\\${nomeDoArquivo(0)}`)).toHaveAttribute('aria-setsize', '120');
  } finally {
    await mimic.fechar();
    await projeto.limpar();
  }
});

test('CA-02.3: @tempo com a árvore rolada e o foco numa linha, scrollTop e o elemento com foco são os mesmos antes e depois das mudanças', async () => {
  const { projeto, mimic, janela, sub } = await abrirComSub();
  try {
    // `sub` é a linha 4 (Ábaco, Beta, linguagens, src, sub); o filho 40 fica no topo da área visível.
    const rolagem = await rolarPara(janela, (5 + 40) * ALTURA_DA_LINHA);
    expect(rolagem).toBe((5 + 40) * ALTURA_DA_LINHA);
    const focada = linhaDoRelativo(janela, `sub\\${nomeDoArquivo(45)}`);
    await focada.click();
    await expect(focada).toBeFocused();
    expect(await rolagemDaLista(janela)).toBe(rolagem);
    // O mesmo elemento (não só a mesma chave): a linha com foco não pode ser desmontada e montada de novo.
    await janela.evaluate(() => ((window as unknown as { __focado: Element | null }).__focado = document.activeElement));
    const mesmoElemento = () => janela.evaluate(() => document.activeElement === (window as unknown as { __focado: Element | null }).__focado);

    // As mudanças caem abaixo da linha com foco, dentro da área visível: `arquivo045b` fica entre o 45 e o 46.
    const criado = join(sub, 'arquivo045b.txt');
    const renomeado = join(sub, 'arquivo045c.txt');
    const linhaCriada = linhaDoRelativo(janela, 'sub\\arquivo045b.txt');
    const linhaRenomeada = linhaDoRelativo(janela, 'sub\\arquivo045c.txt');
    const conferir = async () => {
      expect(await rolagemDaLista(janela), 'scrollTop').toBe(rolagem);
      expect(await mesmoElemento(), 'o mesmo elemento com o foco').toBe(true);
      await expect(focada).toBeFocused();
      await expect(focada).toHaveAttribute('aria-selected', 'true');
    };

    await rodarNoTerminal(janela, `New-Item -ItemType File -Path ${emAspasDoPwsh(criado)} | Out-Null`);
    await quandoNoDisco(() => existsSync(criado));
    await expect(linhaCriada).toBeVisible({ timeout: PRAZO_MS });
    await conferir();

    await rodarNoTerminal(janela, `Rename-Item -LiteralPath ${emAspasDoPwsh(criado)} -NewName 'arquivo045c.txt'`);
    await quandoNoDisco(() => existsSync(renomeado));
    await expect(linhaRenomeada).toBeVisible({ timeout: PRAZO_MS });
    await expect(linhaCriada).toHaveCount(0);
    await conferir();

    await rodarNoTerminal(janela, `Remove-Item -LiteralPath ${emAspasDoPwsh(renomeado)}`);
    await quandoNoDisco(() => !existsSync(renomeado));
    await expect(linhaRenomeada).toHaveCount(0, { timeout: PRAZO_MS });
    await conferir();
  } finally {
    await mimic.fechar();
    await projeto.limpar();
  }
});

test('uma mudança acima da área visível mantém a mesma primeira linha no mesmo lugar e o foco onde estava (R-02.4)', async () => {
  const { projeto, mimic, janela, sub } = await abrirComSub();
  try {
    const rolagem = await rolarPara(janela, (5 + 40) * ALTURA_DA_LINHA + 10);
    const focada = linhaDoRelativo(janela, `sub\\${nomeDoArquivo(45)}`);
    await focada.click();
    await expect(focada).toBeFocused();
    const primeiraVisivel = () =>
      listaDaArvore(janela).evaluate((lista) => {
        const topo = lista.getBoundingClientRect().top;
        const li = [...lista.querySelectorAll<HTMLElement>('[role="treeitem"]')].find((l) => l.getBoundingClientRect().bottom > topo + 1);
        return li ? { chave: li.dataset['foco'], deslocamento: Math.round(li.getBoundingClientRect().top - topo) } : null;
      });
    const antes = await primeiraVisivel();
    expect(antes?.chave).toBe(`item:sub\\${nomeDoArquivo(40)}`);

    // `aaa.txt` entra como primeiro filho de `sub`, acima da área visível: o conteúdo visível não pode descer.
    writeFileSync(join(sub, 'aaa.txt'), '');
    // A linha com foco passa de 46.ª a 47.ª entre os irmãos.
    await expect(focada).toHaveAttribute('aria-posinset', '47', { timeout: PRAZO_MS });
    await expect.poll(primeiraVisivel).toEqual(antes);
    expect(await rolagemDaLista(janela)).toBe(rolagem + ALTURA_DA_LINHA);
    await expect(focada).toBeFocused();

    // E sai de novo: tudo volta à rolagem de antes.
    rmSync(join(sub, 'aaa.txt'));
    await expect(focada).toHaveAttribute('aria-posinset', '46', { timeout: PRAZO_MS });
    await expect.poll(primeiraVisivel).toEqual(antes);
    expect(await rolagemDaLista(janela)).toBe(rolagem);
    await expect(focada).toBeFocused();
  } finally {
    await mimic.fechar();
    await projeto.limpar();
  }
});

test('criar, renomear e apagar uma pasta numa pasta aberta aparece na árvore, um .git criado nela nunca aparece e a pasta fechada não é lida', async () => {
  const projeto = await criarProjeto('basico');
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await abrirPelaInterface(mimic, projeto.pasta);
    await expect(itensDaArvore(janela).first()).toBeVisible();
    await linhaDoNome(janela, 'src').click();
    await expect(linhaDoRelativo(janela, 'src\\index.ts')).toBeVisible();
    const leituras = await contarLeituras(mimic.app);

    // Pasta nova em `src`, aberta e com conteúdo criado depois: a subpasta aberta também é observada.
    mkdirSync(join(projeto.pasta, 'src', 'nova'));
    const nova = linhaDoRelativo(janela, 'src\\nova');
    await expect(nova).toHaveAttribute('aria-expanded', 'false', { timeout: PRAZO_MS });
    await nova.click();
    await expect(nova).toHaveAttribute('aria-expanded', 'true');
    writeFileSync(join(projeto.pasta, 'src', 'nova', 'dentro.ts'), '');
    await expect(linhaDoRelativo(janela, 'src\\nova\\dentro.ts')).toBeVisible({ timeout: PRAZO_MS });

    // `.git` criado dentro de uma pasta aberta, junto com um arquivo comum (o controle): o comum aparece, o `.git` não.
    mkdirSync(join(projeto.pasta, 'src', 'nova', '.git'));
    writeFileSync(join(projeto.pasta, 'src', 'nova', '.git', 'HEAD'), 'ref: refs/heads/main\n');
    writeFileSync(join(projeto.pasta, 'src', 'nova', 'controle.ts'), '');
    await expect(linhaDoRelativo(janela, 'src\\nova\\controle.ts')).toBeVisible({ timeout: PRAZO_MS });
    await expect(linhaDoRelativo(janela, 'src\\nova\\.git')).toHaveCount(0);
    await expect(linhaDoRelativo(janela, 'src\\nova\\dentro.ts')).toHaveAttribute('aria-setsize', '2');

    // Mudança dentro de `Beta` (fechada) e, depois, em `src` (aberta): quando a de `src` aparece, `Beta` continua sem leitura.
    writeFileSync(join(projeto.pasta, 'Beta', 'escondido.txt'), '');
    writeFileSync(join(projeto.pasta, 'src', 'depois.ts'), '');
    await expect(linhaDoRelativo(janela, 'src\\depois.ts')).toBeVisible({ timeout: PRAZO_MS });
    expect((await leituras())['Beta'] ?? 0, 'pasta fechada não é lida (R-02.2)').toBe(0);
    await expect(linhaDoNome(janela, 'Beta')).toHaveAttribute('aria-expanded', 'false');

    // Renomear a pasta aberta por fora: some com o nome velho e aparece com o novo.
    renameSync(join(projeto.pasta, 'src', 'nova'), join(projeto.pasta, 'src', 'outra'));
    await expect(linhaDoRelativo(janela, 'src\\outra')).toHaveCount(1, { timeout: PRAZO_MS });
    await expect(nova).toHaveCount(0);
    // Apagar: some.
    rmSync(join(projeto.pasta, 'src', 'outra'), { recursive: true, force: true });
    await expect(linhaDoRelativo(janela, 'src\\outra')).toHaveCount(0, { timeout: PRAZO_MS });
    await expect(linhaDoRelativo(janela, 'src\\index.ts')).toBeVisible();
  } finally {
    await mimic.fechar();
    await projeto.limpar();
  }
});
