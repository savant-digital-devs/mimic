import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, type Locator, type Page } from '@playwright/test';
import { ABRIR_PROJETO, LOCALIZAR_PASTA, REMOVER_DA_LISTA, TENTAR_DE_NOVO } from '../../src/compartilhado/textos';
import { ALTURA_DA_LINHA } from '../../src/interface/arvore/virtualizacao';
import type { MimicAberto } from './abrir-mimic';
import { montarProjetosJson, type ProjetoGerado } from './dados-do-mimic';

// Apoio dos fluxos de projeto ponta a ponta (plano 03, tarefa 14): abrir pela interface, ler a barra como a pessoa a vê e
// esperar a marca `pronto`. Os testes ficam em testes/e2e/projetos/ e testes/desempenho/CA-01.5-partida.spec.ts.

export const barra = (janela: Page): Locator => janela.getByRole('navigation', { name: 'Projetos' });
export const icones = (janela: Page): Locator => barra(janela).locator('button.icone-projeto');
export const telaInicial = (janela: Page): Locator => janela.getByRole('main', { name: 'Tela inicial' });
export const areaPrincipal = (janela: Page): Locator => janela.getByRole('main', { name: 'Área principal' });
export const arvore = (janela: Page): Locator => janela.getByRole('complementary', { name: 'Árvore de arquivos' });
export const itensDaArvore = (janela: Page): Locator => arvore(janela).getByRole('treeitem');
// D-254/D-294: o seletor de visão fica no fim da barra de status (saiu da barra de título).
export const seletorDeVisao = (janela: Page): Locator => janela.getByRole('contentinfo', { name: 'Barra de status' }).getByRole('radiogroup', { name: 'Visão' });

/**
 * A área do projeto ativo indisponível (R-01.11): uma região com a mensagem como título. Achada pela classe, porque os lados
 * Editor e Terminal também são regiões; o papel e o nome os testes conferem à parte.
 */
export const areaDoIndisponivel = (janela: Page): Locator => areaPrincipal(janela).locator('section.indisponivel');
export const botaoDoIndisponivel = (janela: Page, acao: 'tentar' | 'localizar' | 'remover'): Locator =>
  areaDoIndisponivel(janela).getByRole('button', { name: { tentar: TENTAR_DE_NOVO, localizar: LOCALIZAR_PASTA, remover: REMOVER_DA_LISTA }[acao], exact: true });

export const abrirDoPe = (janela: Page): Locator => barra(janela).getByRole('button', { name: ABRIR_PROJETO });
export const abrirDaTelaInicial = (janela: Page): Locator => telaInicial(janela).getByRole('button', { name: ABRIR_PROJETO });

/** "Abrir projeto" que a pessoa usaria agora: o da tela inicial, se ela está na tela; senão o do pé da barra. */
export async function botaoAbrirProjeto(janela: Page): Promise<Locator> {
  return (await telaInicial(janela).count()) > 0 ? abrirDaTelaInicial(janela) : abrirDoPe(janela);
}

/** Quantas vezes o principal abriu o seletor de pasta (Sistema de teste). */
export async function seletoresAbertos(janela: Page): Promise<number> {
  return (await janela.evaluate(() => window.mimicTeste!.sistema.chamadas())).filter((c) => c.acao === 'escolherPasta').length;
}

/**
 * Escolhe `pasta` em "Abrir projeto" como a pessoa faria: o Sistema de teste devolve a pasta no próximo seletor e o botão
 * visível é clicado. Espera o seletor ser aberto e o pedido terminar (o botão volta a aceitar clique); o resultado (projeto
 * novo, ativado, recusa ou aviso) o teste confere pela barra e pelos avisos.
 */
export async function abrirPelaInterface(mimic: MimicAberto, pasta: string | null): Promise<void> {
  const { janela } = mimic;
  const antes = await seletoresAbertos(janela);
  await janela.evaluate((p) => window.mimicTeste!.sistema.proximaPasta(p), pasta);
  await (await botaoAbrirProjeto(janela)).click();
  await expect.poll(() => seletoresAbertos(janela)).toBe(antes + 1);
  // O pé da barra existe com e sem projeto, e o bloqueio vale para os dois botões (o mesmo `abrindo` da loja).
  await expect(abrirDoPe(janela)).not.toHaveAttribute('aria-disabled', 'true');
}

export interface ProjetoDaBarra {
  /** As iniciais desenhadas no ícone (R-01.5). */
  iniciais: string;
  nome: string;
  /** A chave da paleta (`c1` a `c8`, D-071). */
  cor: string;
  ativo: boolean;
  estado: string;
}

/**
 * A barra de projetos como a pessoa a vê, na ordem: iniciais, nome (do nome acessível "<nome> (<caminho>)", sem o caminho
 * que o principal publica), cor, ativo (`aria-current`) e estado (`data-estado`).
 */
export async function projetosDaBarra(janela: Page): Promise<ProjetoDaBarra[]> {
  const resposta = await janela.evaluate(() => window.mimic.projetos.listar({}));
  if (!resposta.ok) throw new Error('projetos.listar falhou');
  const caminhos = new Map(resposta.valor.projetos.map((p) => [p.id, p.caminho]));
  const lidos = await icones(janela).evaluateAll((botoes) =>
    botoes.map((b) => ({
      id: b.getAttribute('data-projeto-id') ?? '',
      rotulo: b.getAttribute('aria-label') ?? '',
      iniciais: b.querySelector('span')?.textContent ?? '',
      cor: b.getAttribute('data-cor') ?? '',
      ativo: b.getAttribute('aria-current') === 'true',
      estado: b.getAttribute('data-estado') ?? '',
    })),
  );
  return lidos.map(({ id, rotulo, ...resto }) => {
    const sufixo = ` (${caminhos.get(id) ?? ''})`;
    return { ...resto, nome: rotulo.endsWith(sufixo) ? rotulo.slice(0, -sufixo.length) : rotulo };
  });
}

/** O id do projeto aberto com este caminho de exibição, pelo principal. */
export async function idDoProjeto(janela: Page, caminho: string): Promise<string> {
  const resposta = await janela.evaluate(() => window.mimic.projetos.listar({}));
  if (!resposta.ok) throw new Error('projetos.listar falhou');
  const projeto = resposta.valor.projetos.find((p) => p.caminho === caminho);
  if (!projeto) throw new Error(`nenhum projeto aberto em ${caminho}`);
  return projeto.id;
}

/** O projeto publicado pelo principal (estado e motivo inclusos). */
export async function projetoNoPrincipal(janela: Page, projetoId: string): Promise<{ estado: string; motivo: string | null; nome: string; cor: string; caminho: string } | null> {
  const resposta = await janela.evaluate(() => window.mimic.projetos.listar({}));
  if (!resposta.ok) throw new Error('projetos.listar falhou');
  return resposta.valor.projetos.find((p) => p.id === projetoId) ?? null;
}

/**
 * Espera a marca `pronto` (CA-G.4) do documento atual e devolve o instante dela, em ms desde a época. Uma por carga: depois
 * de recarregar a página, é a do documento novo.
 */
export async function esperarPronto(janela: Page, timeout = 30_000): Promise<number> {
  return (await marcaPronto(janela, timeout)).ms;
}

/**
 * Como `esperarPronto`, com o que estava na tela na hora da marca: `"<projetoId> <estado>"` do ativo, ou `null` na tela
 * inicial (D-137: a medição confere que a marca não veio de um ativo que ia ser trocado).
 */
export async function marcaPronto(janela: Page, timeout = 30_000): Promise<{ ms: number; ativo: string | null }> {
  await janela.waitForFunction(() => window.mimicTeste?.marcas().some((m) => m.nome === 'pronto') === true, undefined, { timeout });
  const marca = await janela.evaluate(() => window.mimicTeste!.marcas().find((m) => m.nome === 'pronto')!);
  return { ms: marca.ms, ativo: marca.detalhe ?? null };
}

/**
 * Os textos de todas as linhas da árvore, na ordem da lista inteira. A árvore é virtualizada (D-146): só as linhas da área
 * visível, mais a folga, estão no DOM. Aqui a lista é rolada de uma altura visível por vez, cada passo espera a janela
 * desenhada alcançar a rolagem, e as linhas são lidas pelo índice (`data-linha`); no fim a rolagem volta à de antes. Lança
 * erro se algum índice entre 0 e o último não foi visto (lista com buraco). Para pastas de tamanho normal: a pasta no teto
 * se confere pelas pontas.
 */
export async function textosDaArvoreInteira(janela: Page): Promise<string[]> {
  return arvore(janela)
    .getByRole('tree')
    .evaluate(async (lista: HTMLElement, alturaDaLinha: number) => {
      const quadro = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
      const linhasNoDom = () => Array.from(lista.querySelectorAll<HTMLElement>('[role="treeitem"][data-linha]'));
      const textos = new Map<number, string>();
      const anterior = lista.scrollTop;
      for (let topo = 0; ; topo += Math.max(1, lista.clientHeight)) {
        lista.scrollTop = topo;
        // A última linha visível com esta rolagem (a janela desenhada pode ainda ser a de antes).
        const conteudo = lista.scrollHeight;
        const alvo = Math.floor((Math.min(conteudo, lista.scrollTop + lista.clientHeight) - 1) / alturaDaLinha);
        for (let i = 0; i < 60 && !linhasNoDom().some((li) => Number(li.dataset['linha']) === alvo); i++) await quadro();
        for (const li of linhasNoDom()) textos.set(Number(li.dataset['linha']), (li.textContent ?? '').replace(/\s+/g, ' ').trim());
        if (lista.scrollTop + lista.clientHeight >= lista.scrollHeight - 1) break;
      }
      lista.scrollTop = anterior;
      await quadro();
      const total = textos.size === 0 ? 0 : Math.max(...textos.keys()) + 1;
      const saida: string[] = [];
      for (let i = 0; i < total; i++) {
        const texto = textos.get(i);
        if (texto === undefined) throw new Error(`linha ${i} da árvore nunca foi desenhada`);
        saida.push(texto);
      }
      return saida;
    }, ALTURA_DA_LINHA);
}

/**
 * As `<img>` da página que não são do próprio Mimic, pelo `outerHTML` (lista vazia: nenhuma imagem estranha). São do Mimic só
 * o ícone da barra de título e o da tela inicial (pela classe) e os ícones de arquivo da árvore: `img.icone-do-arquivo`
 * dentro de um `treeitem` da árvore, com endereço `app://` e só os atributos que `IconeDoArquivo` põe. Qualquer outra (por
 * exemplo, uma nascida de um nome hostil, com `src=x` ou `onerror`, ou com a classe do ícone fora da árvore) é devolvida.
 */
export async function imagensEstranhas(janela: Page): Promise<string[]> {
  return janela.locator('img').evaluateAll((imagens) => {
    const atributosDoIcone = new Set(['class', 'src', 'alt', 'draggable', 'width', 'height']);
    const doMimic = (img: Element): boolean => {
      if (img.matches('.barra-de-titulo__icone, .tela-inicial__icone')) return img.getAttributeNames().every((a) => !a.startsWith('on'));
      if (img.getAttribute('class') !== 'icone-do-arquivo') return false;
      const item = img.closest('[role="treeitem"]');
      return (
        item !== null &&
        img.parentElement === item &&
        item.closest('aside[data-regiao="arvore"] [role="tree"]') !== null &&
        (img as HTMLImageElement).src.startsWith('app://') &&
        img.getAttribute('alt') === '' &&
        img.getAttributeNames().every((a) => atributosDoIcone.has(a))
      );
    };
    return imagens.filter((img) => !doMimic(img)).map((img) => img.outerHTML);
  });
}

/** O elemento com o foco está dentro de `alvo`. */
export async function focoDentroDe(alvo: Locator): Promise<boolean> {
  return alvo.evaluate((raiz) => raiz.contains(document.activeElement));
}

/** Grava `<pastaDados>\dados\projetos.json` com estes projetos (formato atual) e o ativo pedido. */
export async function gravarProjetos(pastaDados: string, projetos: ProjetoGerado[], ativoId: string | null): Promise<void> {
  await mkdir(join(pastaDados, 'dados'), { recursive: true });
  await writeFile(join(pastaDados, 'dados', 'projetos.json'), `${JSON.stringify(montarProjetosJson(projetos, ativoId), null, 2)}\n`);
}
