import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, type ElectronApplication, type Locator, type Page } from '@playwright/test';
import { LOCALIZAR_PASTA, REMOVER_DA_LISTA, TENTAR_DE_NOVO } from '../../src/compartilhado/textos';
import { ALTURA_DA_LINHA } from '../../src/interface/arvore/virtualizacao';
import type { MimicAberto } from './abrir-mimic';
import { montarProjetosJson, type ProjetoGerado, type WorkspaceGerado } from './dados-do-mimic';

// Apoio dos fluxos de projeto ponta a ponta (plano 03, tarefa 14; workspaces no plano 18a, tarefa 10): abrir pasta pela
// interface, ler a coluna de workspaces e o seletor de projetos como a pessoa os vê e esperar a marca `pronto`. Os testes ficam
// em testes/e2e/projetos/, testes/e2e/workspaces/ e testes/desempenho/CA-01.5-partida.spec.ts. Os seletores são os das tarefas
// 11 (coluna) e 12 (seletor e menu do projeto) do plano 18a: os e2e que dependem deles só passam depois dessas tarefas.

export const ABRIR_PASTA = 'Abrir pasta…';
export const TITULO_DA_JANELA = 'Mimic Labs';

/** A coluna da esquerda (R-17.1): um botão por workspace. */
export const colunaDeWorkspaces = (janela: Page): Locator => janela.locator('nav[aria-label="Workspaces"]');
/** Os botões de workspace da coluna, na ordem (R-17.1). */
export const botoesDeWorkspace = (janela: Page): Locator => colunaDeWorkspaces(janela).locator('button[data-workspace-id]');
/** O botão do workspace pelo id. */
export const botaoDoWorkspace = (janela: Page, workspaceId: string): Locator => colunaDeWorkspaces(janela).locator(`button[data-workspace-id="${workspaceId}"]`);
/** O seletor de projetos do topo do explorador (R-17.4). */
export const seletorDeProjetos = (janela: Page): Locator => janela.locator('[role=combobox][aria-label="Projeto"]');
/** As opções da lista do seletor (só existem com a lista aberta). */
export const opcoesDoSeletor = (janela: Page): Locator => janela.getByRole('listbox').getByRole('option');
/** Nome antigo da coluna, mantido para os testes que ainda a chamam de barra. */
export const barra = colunaDeWorkspaces;
/**
 * Os projetos do workspace ativo: opções da lista do seletor (os ícones de projeto saíram da coluna, R-17.1). Só existem com a
 * lista aberta: para "nenhum projeto aberto", use `quantosProjetosAbertos` (a visão do principal), nunca `toHaveCount(0)` aqui.
 */
export const icones = opcoesDoSeletor;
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

/** O "+" do pé da coluna (R-17.1): menu com "Novo workspace…" e "Abrir pasta…". */
export const abrirDoPe = (janela: Page): Locator => colunaDeWorkspaces(janela).getByRole('button', { name: /^(\+|Abrir pasta|Novo workspace|Adicionar)/ });
export const abrirDaTelaInicial = (janela: Page): Locator => telaInicial(janela).getByRole('button', { name: ABRIR_PASTA });

/**
 * O diálogo que a pasta escolhida abre (R-17.7): "Adicionar a" (pasta que vira projeto) ou "Novo workspace" (sem workspace, ou
 * pasta com repositórios).
 */
export const dialogoDaPasta = (janela: Page): Locator => janela.getByRole('dialog', { name: /^(Adicionar a|Novo workspace)/ });

/** Quantas vezes o principal abriu o seletor de pasta (Sistema de teste). */
export async function seletoresAbertos(janela: Page): Promise<number> {
  return (await janela.evaluate(() => window.mimicTeste!.sistema.chamadas())).filter((c) => c.acao === 'escolherPasta').length;
}

/** Atributo que marca os avisos já na tela antes de uma ação: o que vier sem ele nasceu depois dela. */
const MARCA_DE_AVISO_ANTIGO = 'data-aviso-anterior-do-teste';

/** Marca os avisos (`alert`) que já estão na tela, para `dialogoQueApareceu` só aceitar os que vierem depois. */
async function marcarAvisosAntigos(janela: Page): Promise<void> {
  await janela.evaluate((marca) => {
    for (const aviso of document.querySelectorAll('[role="alert"]')) aviso.setAttribute(marca, '');
  }, MARCA_DE_AVISO_ANTIGO);
}

/**
 * O diálogo da pasta escolhida, se aparecer; `null` se em vez dele aparece um aviso novo (recusa, aviso) ou nada em 4 s (a procura
 * de repositórios pode levar até 3 s, R-17.8). O diálogo é olhado primeiro a cada volta, e só conta o aviso que nasceu depois de
 * `marcarAvisosAntigos`: uma recusa antiga ainda na tela não faz o ajudante pular o diálogo.
 */
async function dialogoQueApareceu(janela: Page): Promise<Locator | null> {
  const dialogo = dialogoDaPasta(janela);
  const avisoNovo = janela.locator(`[role="alert"]:not([${MARCA_DE_AVISO_ANTIGO}])`);
  const limite = Date.now() + 4_000;
  while (Date.now() < limite) {
    if (await dialogo.first().isVisible()) return dialogo;
    if ((await avisoNovo.count()) > 0) return (await dialogo.first().isVisible()) ? dialogo : null;
    await new Promise((resolver) => setTimeout(resolver, 50));
  }
  return null;
}

/**
 * Escolhe `pasta` em "Abrir pasta…" como a pessoa faria, pelo caminho mais curto: o Sistema de teste devolve a pasta no próximo
 * seletor (Ctrl+O, R-17.6, vale com e sem a tela inicial) e, se a pasta abre o diálogo "Adicionar a" ou "Novo workspace",
 * ele é confirmado com os valores que vêm preenchidos (workspace ativo pré-selecionado; nome da pasta). Espera o seletor ser
 * aberto e o pedido terminar; o resultado (projeto novo, ativado, recusa ou aviso) o teste confere pelo seletor e pelos avisos.
 */
export async function abrirPelaInterface(mimic: MimicAberto, pasta: string | null): Promise<void> {
  await escolherPasta(mimic.janela, pasta);
}

/** O mesmo de `abrirPelaInterface`, só com a janela (as montagens de estado não têm o Mimic aberto inteiro). */
export async function escolherPasta(janela: Page, pasta: string | null): Promise<void> {
  const antes = await seletoresAbertos(janela);
  await marcarAvisosAntigos(janela);
  await janela.evaluate((p) => window.mimicTeste!.sistema.proximaPasta(p), pasta);
  await janela.keyboard.press('Control+O');
  await expect.poll(() => seletoresAbertos(janela)).toBe(antes + 1);
  if (pasta === null) return;
  const dialogo = await dialogoQueApareceu(janela);
  if (dialogo !== null) {
    const confirmar = dialogo.getByRole('button', { name: /^(Adicionar|Criar)$/ });
    // "Criar" do "Novo workspace" não aceita clique enquanto a procura de repositórios anda (R-17.9).
    await expect(confirmar).not.toHaveAttribute('aria-disabled', 'true', { timeout: 10_000 });
    await confirmar.click();
    await dialogo.waitFor({ state: 'detached' });
  }
}

/**
 * Monta um workspace com estas pastas (cada uma vira um projeto): a primeira passa por "Abrir pasta…" e "Novo workspace" (ou
 * vai direto ao diálogo, sem workspace nenhum), com `nome` se vier; as outras entram nele por "Abrir pasta…" e "Adicionar a"
 * (o workspace ativo, o novo, vem pré-selecionado).
 */
export async function abrirWorkspaceCom(mimic: MimicAberto, pastas: string[], nome?: string): Promise<void> {
  const { janela } = mimic;
  const [primeira, ...outras] = pastas;
  if (primeira === undefined) throw new Error('abrirWorkspaceCom pede ao menos uma pasta');
  const antes = await seletoresAbertos(janela);
  await marcarAvisosAntigos(janela);
  await janela.evaluate((p) => window.mimicTeste!.sistema.proximaPasta(p), primeira);
  await janela.keyboard.press('Control+O');
  await expect.poll(() => seletoresAbertos(janela)).toBe(antes + 1);
  let dialogo = await dialogoQueApareceu(janela);
  if (dialogo === null) throw new Error(`a pasta ${primeira} não abriu o diálogo "Adicionar a" nem "Novo workspace"`);
  // O nome do diálogo vem do título (`aria-labelledby`), não de `aria-label`.
  if (await janela.getByRole('dialog', { name: /^Adicionar a/ }).isVisible()) {
    await dialogo.getByRole('radio', { name: /^Novo workspace/ }).check();
    await dialogo.getByRole('button', { name: /^Adicionar$/ }).click();
    dialogo = janela.getByRole('dialog', { name: /^Novo workspace/ });
    await dialogo.waitFor();
  }
  if (nome !== undefined) await dialogo.getByRole('textbox', { name: /^Nome/ }).fill(nome);
  const criar = dialogo.getByRole('button', { name: 'Criar' });
  await expect(criar).not.toHaveAttribute('aria-disabled', 'true', { timeout: 10_000 });
  await criar.click();
  await dialogo.waitFor({ state: 'detached' });
  for (const pasta of outras) await abrirPelaInterface(mimic, pasta);
}

/** A opção da lista do seletor cujo nome falado ("<nome>, <indicadores>") começa por `nome`. */
function opcaoDoProjeto(janela: Page, nome: string): Locator {
  const escapado = nome.replace(/[.*+?^${}()|[\]\\]/g, (c) => `\\${c}`);
  return opcoesDoSeletor(janela).filter({ hasText: new RegExp(`^${escapado}(,|$)`) }).first();
}

/** Escolhe o projeto `nome` pelo seletor (R-17.4): abre a lista e clica a opção. */
export async function ativarProjetoPeloSeletor(janela: Page, nome: string): Promise<void> {
  await seletorDeProjetos(janela).click();
  await opcaoDoProjeto(janela, nome).click();
  await expect(opcoesDoSeletor(janela)).toHaveCount(0);
  await expect(seletorDeProjetos(janela)).toContainText(nome);
}

/**
 * Escolhe o projeto da posição `indice` no seletor (R-17.4), como o clique no ícone da barra de antes: abre a lista (a do topo do
 * explorador, ou a flutuante com a árvore fora da tela), clica a opção e espera ela fechar e o projeto ficar selecionado.
 */
export async function ativarProjetoNaPosicao(janela: Page, indice: number): Promise<void> {
  await abrirListaDoSeletor(janela);
  const id = await opcoesDoSeletor(janela).nth(indice).getAttribute('data-projeto-id');
  await opcoesDoSeletor(janela).nth(indice).click();
  await expect(opcoesDoSeletor(janela)).toHaveCount(0);
  await expect.poll(async () => {
    const resposta = await janela.evaluate(() => window.mimic.projetos.listar({}));
    return resposta.ok ? resposta.valor.ativoId : null;
  }).toBe(id);
}

/** O menu do projeto `nome` (R-17.4): botão direito na opção da lista do seletor; devolve o menu aberto. */
export async function menuDoProjeto(janela: Page, nome: string): Promise<Locator> {
  await seletorDeProjetos(janela).click();
  await opcaoDoProjeto(janela, nome).click({ button: 'right' });
  const menu = janela.getByRole('menu');
  await menu.getByRole('menuitem').first().waitFor();
  return menu;
}

/**
 * A janela do Mimic, achada pelo título "Mimic Labs" (R-17.3: os quatro títulos o têm; a janela do DevTools não). Falha em
 * 10 s com a lista dos títulos que havia, em vez de pegar a primeira janela.
 */
export async function janelaDoMimic(app: ElectronApplication, prazoMs = 10_000): Promise<Page> {
  const limite = Date.now() + prazoMs;
  let vistos: string[];
  do {
    vistos = [];
    for (const janela of app.windows()) {
      const titulo = await janela.title().catch(() => '');
      vistos.push(titulo);
      if (titulo.includes(TITULO_DA_JANELA)) return janela;
    }
    await new Promise((resolver) => setTimeout(resolver, 100));
  } while (Date.now() < limite);
  const lista = vistos.length === 0 ? '(nenhuma janela)' : vistos.map((t) => `"${t}"`).join(', ');
  throw new Error(`Nenhuma janela com o título "${TITULO_DA_JANELA}" em ${prazoMs / 1000} s. Títulos vistos: ${lista}.`);
}

export interface ProjetoDaBarra {
  /** Sem iniciais desde R-17.1 (os ícones de projeto saíram); fica vazio. */
  iniciais: string;
  nome: string;
  /** A chave da paleta (`c1` a `c8`, D-071). */
  cor: string;
  ativo: boolean;
  estado: string;
}

/**
 * Abre a lista do seletor de projetos: a do topo do explorador, ou, com a árvore fora da tela (projeto ativo indisponível, árvore
 * escondida, módulo na tela), a do seletor flutuante por Ctrl+Shift+O (R-17.4). Espera as opções.
 */
export async function abrirListaDoSeletor(janela: Page): Promise<void> {
  if ((await opcoesDoSeletor(janela).count()) > 0) return;
  if (await seletorDeProjetos(janela).isVisible()) await seletorDeProjetos(janela).click();
  else await janela.keyboard.press('Control+Shift+O');
  await opcoesDoSeletor(janela).first().waitFor();
}

/**
 * Os projetos do workspace ativo como a pessoa os vê no seletor, na ordem: nome (do nome falado "<nome>, <indicadores>"), cor
 * (`data-cor`), ativo (`aria-selected`) e estado (`data-estado`). Abre a lista (`abrirListaDoSeletor`), lê e a fecha com Esc.
 */
export async function projetosDaBarra(janela: Page): Promise<ProjetoDaBarra[]> {
  const aberta = (await opcoesDoSeletor(janela).count()) > 0;
  if (!aberta) await abrirListaDoSeletor(janela);
  const lidos = await opcoesDoSeletor(janela).evaluateAll((opcoes) =>
    opcoes.map((o) => ({
      rotulo: o.getAttribute('aria-label') ?? '',
      cor: o.getAttribute('data-cor') ?? '',
      ativo: o.getAttribute('aria-selected') === 'true',
      estado: o.getAttribute('data-estado') ?? '',
    })),
  );
  if (!aberta) {
    await janela.keyboard.press('Escape');
    await expect(opcoesDoSeletor(janela)).toHaveCount(0);
  }
  return lidos.map(({ rotulo, ...resto }) => ({ iniciais: '', nome: rotulo.split(',')[0]!, ...resto }));
}


/** Quantos projetos estão abertos, pela visão do principal (`projetos.listar`). */
export async function quantosProjetosAbertos(janela: Page): Promise<number> {
  const resposta = await janela.evaluate(() => window.mimic.projetos.listar({}));
  if (!resposta.ok) throw new Error('projetos.listar falhou');
  return resposta.valor.projetos.length;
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
 * o ícone da barra de título, o da tela inicial e o do topo da coluna (pela classe), o ícone de cada botão de workspace (dentro
 * do botão, com endereço `app://`) e os ícones de arquivo da árvore: `img.icone-do-arquivo`
 * dentro de um `treeitem` da árvore, com endereço `app://` e só os atributos que `IconeDoArquivo` põe. Qualquer outra (por
 * exemplo, uma nascida de um nome hostil, com `src=x` ou `onerror`, ou com a classe do ícone fora da árvore) é devolvida.
 */
export async function imagensEstranhas(janela: Page): Promise<string[]> {
  return janela.locator('img').evaluateAll((imagens) => {
    const atributosDoIcone = new Set(['class', 'src', 'alt', 'draggable', 'width', 'height']);
    const doMimic = (img: Element): boolean => {
      if (img.matches('.barra-de-titulo__icone, .tela-inicial__icone, .coluna-de-workspaces__icone')) return img.getAttributeNames().every((a) => !a.startsWith('on'));
      // O ícone do workspace (R-17.1): da biblioteca embutida, dentro do botão dele na coluna.
      if (img.getAttribute('class') === 'botao-de-workspace__icone')
        return (
          img.parentElement?.matches('nav[aria-label="Workspaces"] button[data-workspace-id]') === true &&
          (img as HTMLImageElement).src.startsWith('app://') &&
          img.getAttribute('alt') === '' &&
          img.getAttributeNames().every((a) => atributosDoIcone.has(a))
        );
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

/** Grava `<pastaDados>\dados\projetos.json` com estes projetos e workspaces (formato 5) e o projeto ativo pedido. */
export async function gravarWorkspaces(pastaDados: string, projetos: ProjetoGerado[], ativoId: string | null, workspaces: WorkspaceGerado[]): Promise<void> {
  await mkdir(join(pastaDados, 'dados'), { recursive: true });
  await writeFile(join(pastaDados, 'dados', 'projetos.json'), `${JSON.stringify(montarProjetosJson(projetos, ativoId, workspaces), null, 2)}
`);
}

/** Grava `<pastaDados>\dados\projetos.json` com estes projetos (formato atual) e o ativo pedido. */
export async function gravarProjetos(pastaDados: string, projetos: ProjetoGerado[], ativoId: string | null): Promise<void> {
  await mkdir(join(pastaDados, 'dados'), { recursive: true });
  await writeFile(join(pastaDados, 'dados', 'projetos.json'), `${JSON.stringify(montarProjetosJson(projetos, ativoId), null, 2)}\n`);
}
