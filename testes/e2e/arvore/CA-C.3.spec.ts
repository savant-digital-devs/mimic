import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { linhaDoNome, linhaDoRelativo } from '../../apoio/arvore-na-interface';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { criarProjeto } from '../../apoio/projeto-de-teste';
import { abrirPelaInterface, gravarProjetos, itensDaArvore, textosDaArvoreInteira } from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';

// CA-C.3 (fatia 03, dívida da D-143), sobre o projeto "básico": ordem natural (`arquivo2` antes de `arquivo10`), o arquivo
// com atributo oculto do Windows e o ignorado pelo `.gitignore` aparecem (R-02.1), e `.git` de subpasta não aparece.

test('CA-C.3: arquivo2 aparece antes de arquivo10', async () => {
  const projeto = await criarProjeto('basico');
  const mimic = await abrirMimic();
  try {
    await abrirPelaInterface(mimic, projeto.pasta);
    await expect(itensDaArvore(mimic.janela).first()).toBeVisible();
    const textos = await textosDaArvoreInteira(mimic.janela);
    const posicao = (nome: string) => {
      const i = textos.indexOf(nome);
      expect(i, nome).toBeGreaterThanOrEqual(0);
      return i;
    };
    // Arquivo1 < arquivo2 < arquivo10, sem olhar a caixa (D-125).
    expect(posicao('Arquivo1.txt')).toBeLessThan(posicao('arquivo2.txt'));
    expect(posicao('arquivo2.txt')).toBeLessThan(posicao('arquivo10.txt'));
    expect(posicao('arquivo10.txt')).toBe(posicao('arquivo2.txt') + 1);
  } finally {
    await mimic.fechar();
    await projeto.limpar();
  }
});

test('CA-C.3: um arquivo oculto e um ignorado pelo git aparecem e a pasta sub\\.git não aparece', async () => {
  const projeto = await criarProjeto('basico');
  mkdirSync(join(projeto.pasta, 'sub', '.git', 'refs'), { recursive: true });
  writeFileSync(join(projeto.pasta, 'sub', '.git', 'HEAD'), 'ref: refs/heads/main\n');
  writeFileSync(join(projeto.pasta, 'sub', 'codigo.ts'), 'export {};\n');
  // Com F-17 (R-17.7), "Abrir pasta…" numa pasta que contém um repositório (`sub`) vai para a procura e abre o repositório, não
  // a pasta: o projeto da pasta inteira já vem gravado em projetos.json (a árvore é o que o teste confere).
  const pastaDados = pastaTemporaria('mimic-cac3-');
  await gravarProjetos(pastaDados, [{ id: 'p1', nomeExibicao: 'basico', cor: 'c1', pasta: projeto.pasta }], 'p1');
  const mimic = await abrirMimic({ pastaDados });
  const { janela } = mimic;
  try {
    await expect(itensDaArvore(janela).first()).toBeVisible();
    const textos = await textosDaArvoreInteira(janela);
    // `oculto.txt` tem o atributo H (gerar.mjs) e `ignorado.log` está no `.gitignore` do projeto.
    expect(textos).toContain('oculto.txt');
    expect(textos).toContain('ignorado.log');
    expect(textos).toContain('.gitignore');
    expect(textos).not.toContain('.git');

    const sub = linhaDoNome(janela, 'sub');
    await sub.click();
    await expect(sub).toHaveAttribute('aria-expanded', 'true');
    await expect(linhaDoRelativo(janela, 'sub\\codigo.ts')).toBeVisible();
    // Dentro de `sub`, só `codigo.ts`: o `.git` da subpasta não é linha (a posição entre irmãos conta 1).
    await expect(linhaDoRelativo(janela, 'sub\\codigo.ts')).toHaveAttribute('aria-setsize', '1');
    await expect(linhaDoRelativo(janela, 'sub\\.git')).toHaveCount(0);
  } finally {
    await mimic.fechar();
    await projeto.limpar();
    rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
