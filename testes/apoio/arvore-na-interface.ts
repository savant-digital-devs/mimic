// Apoio dos e2e da árvore de arquivos completa (fatia 03, dívida da D-143): achar linhas pelo nome ou pelo relativo, ler o
// tipo do ícone pelo endereço servido, ler a árvore inteira rolando (a lista é virtualizada, D-146), contar as leituras de
// pasta que a interface pede e negar a leitura de uma pasta por ACL. Os testes ficam em testes/e2e/arvore/.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { expect, type ElectronApplication, type Locator, type Page } from '@playwright/test';
import { ALTURA_DA_LINHA } from '../../src/interface/arvore/virtualizacao';
import { arvore } from './projetos-na-interface';

export const listaDaArvore = (janela: Page): Locator => arvore(janela).getByRole('tree');

/** A linha da árvore com este nome acessível exato (o texto da linha: nome, mais "link" na marca de link). */
export const linhaDoNome = (janela: Page, nome: string): Locator => arvore(janela).getByRole('treeitem', { name: nome, exact: true });

/** Seletor CSS da linha do item pelo relativo (`data-foco="item:<relativo>"`, D-131), com `\` e aspas escapados. */
export function seletorDoRelativo(relativo: string): string {
  return `[data-foco="item:${relativo.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"]`;
}

export const linhaDoRelativo = (janela: Page, relativo: string): Locator => arvore(janela).locator(seletorDoRelativo(relativo));

/**
 * O tipo do ícone pelo endereço servido (`app://.../assets/<tipo>-<hash de 8>.svg`). Lança se o endereço não for de
 * `app://` ou não tiver esse formato: o teste nunca aceita `data:` nem outro esquema (D-122).
 */
export function tipoDoEndereco(src: string): string {
  if (!src.startsWith('app://')) throw new Error(`ícone fora de app://: ${src.slice(0, 80)}`);
  const arquivo = new URL(src).pathname.split('/').at(-1) ?? '';
  const partes = /^(.+)-[\w-]{8}\.svg$/.exec(arquivo);
  if (!partes) throw new Error(`endereço de ícone fora do formato: ${src}`);
  return partes[1]!;
}

/** O tipo do ícone desenhado na linha. */
export async function tipoDoIcone(linha: Locator): Promise<string> {
  const src = await linha.locator('img.icone-do-arquivo').evaluate((img) => (img as HTMLImageElement).src);
  return tipoDoEndereco(src);
}

export interface LinhaLida {
  texto: string;
  /** Endereço do ícone (`src` resolvido), ou `null` sem ícone (linha de estado, indicador de leitura). */
  icone: string | null;
  nivel: number;
  expandida: string | null;
  chave: string | null;
}

/**
 * Todas as linhas da árvore, na ordem da lista inteira, com ícone, nível, `aria-expanded` e chave: rola a lista de uma altura
 * visível por vez (como `textosDaArvoreInteira`), espera cada janela desenhada e volta a rolagem à de antes. Lança se algum
 * índice não foi visto.
 */
export async function linhasDaArvoreInteira(janela: Page): Promise<LinhaLida[]> {
  return listaDaArvore(janela).evaluate(async (lista: HTMLElement, alturaDaLinha: number) => {
    const quadro = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
    const linhasNoDom = () => Array.from(lista.querySelectorAll<HTMLElement>('[role="treeitem"][data-linha]'));
    const lidas = new Map<number, { texto: string; icone: string | null; nivel: number; expandida: string | null; chave: string | null }>();
    const anterior = lista.scrollTop;
    for (let topo = 0; ; topo += Math.max(1, lista.clientHeight)) {
      lista.scrollTop = topo;
      const conteudo = lista.scrollHeight;
      const alvo = Math.floor((Math.min(conteudo, lista.scrollTop + lista.clientHeight) - 1) / alturaDaLinha);
      for (let i = 0; i < 60 && !linhasNoDom().some((li) => Number(li.dataset['linha']) === alvo); i++) await quadro();
      for (const li of linhasNoDom()) {
        const img = li.querySelector<HTMLImageElement>('img');
        lidas.set(Number(li.dataset['linha']), {
          texto: (li.textContent ?? '').replace(/\s+/g, ' ').trim(),
          icone: img ? img.src : null,
          nivel: Number(li.getAttribute('aria-level')),
          expandida: li.getAttribute('aria-expanded'),
          chave: li.dataset['foco']?.replace(/^item:/, '') ?? null,
        });
      }
      if (lista.scrollTop + lista.clientHeight >= lista.scrollHeight - 1) break;
    }
    lista.scrollTop = anterior;
    await quadro();
    const total = lidas.size === 0 ? 0 : Math.max(...lidas.keys()) + 1;
    const saida = [];
    for (let i = 0; i < total; i++) {
      const lida = lidas.get(i);
      if (lida === undefined) throw new Error(`linha ${i} da árvore nunca foi desenhada`);
      saida.push(lida);
    }
    return saida;
  }, ALTURA_DA_LINHA);
}

/**
 * Rola a lista até a linha do relativo ficar desenhada e à vista (a virtualização só desenha a janela visível) e devolve o
 * locator dela. Lança se a linha não existe na árvore inteira.
 */
export async function mostrarLinha(janela: Page, relativo: string): Promise<Locator> {
  const indice = (await linhasDaArvoreInteira(janela)).findIndex((l) => l.chave === relativo);
  if (indice < 0) throw new Error(`a linha ${relativo} não está na árvore`);
  await rolarPara(janela, Math.max(0, (indice - 2) * ALTURA_DA_LINHA));
  const linha = linhaDoRelativo(janela, relativo);
  await expect(linha).toBeInViewport();
  return linha;
}

/** O projeto ativo pelo principal: id, pasta e caminho de exibição. */
export async function projetoAtivo(janela: Page): Promise<{ projetoId: string; pastaId: string; caminho: string }> {
  const resposta = (await janela.evaluate(() => window.mimic.projetos.listar({}))) as {
    ok: boolean;
    valor: { ativoId: string | null; projetos: Array<{ id: string; pastaId: string; caminho: string }> };
  };
  const ativo = resposta.valor.projetos.find((p) => p.id === resposta.valor.ativoId);
  if (!ativo) throw new Error('nenhum projeto ativo');
  return { projetoId: ativo.id, pastaId: ativo.pastaId, caminho: ativo.caminho };
}

/**
 * Espera a observação de disco do projeto ativo chegar a este estado (`arvore.estadoDaObservacao`). Com `ativa`, a releitura
 * de tudo que o gerente pede ao assinar (emenda 3 do plano 04) já foi emitida. A ligação tem dois passos com prazo próprio de
 * 2 s cada (o tipo da unidade pelo `powershell.exe`, D-110, e a assinatura, D-105): o prazo daqui cobre os dois com folga.
 */
export async function esperarObservacao(janela: Page, estado: 'ativa' | 'falhou' | 'consulta' | 'parada'): Promise<void> {
  const { projetoId, pastaId } = await projetoAtivo(janela);
  await expect
    .poll(
      async () => {
        const r = (await janela.evaluate((e) => window.mimic.arvore.estadoDaObservacao(e), { projetoId, pastaId })) as { ok: boolean; valor?: { estado: string } };
        return r.ok ? r.valor!.estado : null;
      },
      { timeout: 10_000 },
    )
    .toBe(estado);
}

/** As chamadas do Sistema de teste com esta ação (`copiarTexto`, `selecionarNoExplorer`, `mostrarNoExplorer`...). */
export async function chamadasDoSistema(janela: Page, acao: string): Promise<string[]> {
  return (await janela.evaluate(() => window.mimicTeste!.sistema.chamadas())).filter((c) => c.acao === acao).map((c) => c.valor);
}

/**
 * Passa a contar, no processo principal, os pedidos `arvore.listarPasta` que chegam da interface, por relativo. A API da
 * página é congelada pelo `contextBridge`; por isso o contador embrulha o manipulador registrado no `ipcMain` (o mapa
 * `_invokeHandlers` do Electron, interno: se ele mudar de forma, este apoio lança em vez de contar zero). Devolve a função
 * que lê a contagem; instalar de novo zera.
 */
export async function contarLeituras(app: ElectronApplication): Promise<() => Promise<Record<string, number>>> {
  await app.evaluate(({ ipcMain }) => {
    const g = globalThis as unknown as { __leiturasDaArvore?: Record<string, number>; __listarOriginal?: (...args: unknown[]) => unknown };
    const mapa = (ipcMain as unknown as { _invokeHandlers?: Map<string, (...args: unknown[]) => unknown> })._invokeHandlers;
    if (!(mapa instanceof Map) || !mapa.has('arvore.listarPasta')) throw new Error('manipulador de arvore.listarPasta não encontrado no ipcMain');
    g.__listarOriginal ??= mapa.get('arvore.listarPasta');
    const original = g.__listarOriginal!;
    g.__leiturasDaArvore = {};
    mapa.set('arvore.listarPasta', (...args: unknown[]) => {
      const entrada = args[1] as { relativo?: unknown } | undefined;
      const chave = typeof entrada?.relativo === 'string' ? entrada.relativo : '?';
      g.__leiturasDaArvore![chave] = (g.__leiturasDaArvore![chave] ?? 0) + 1;
      return original(...args);
    });
  });
  return () => app.evaluate(() => ({ ...(globalThis as unknown as { __leiturasDaArvore: Record<string, number> }).__leiturasDaArvore }));
}

/** Rola a lista até `px` e espera o quadro em que a janela desenhada acompanha. */
export async function rolarPara(janela: Page, px: number): Promise<number> {
  return listaDaArvore(janela).evaluate(async (lista: HTMLElement, alvo: number) => {
    lista.scrollTop = alvo;
    await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
    return lista.scrollTop;
  }, px);
}

export const rolagemDaLista = (janela: Page): Promise<number> => listaDaArvore(janela).evaluate((l) => l.scrollTop);

/** O `data-foco` do elemento com o foco (ou `null`). */
export const focoAtual = (janela: Page): Promise<string | null> => janela.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset['foco'] ?? null);

// --------------------------------------------------------------------------------------------------------- leitura negada

const ICACLS = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'icacls.exe');
const WHOAMI = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'whoami.exe');

function regraDoUsuario(): string {
  const linha = execFileSync(WHOAMI, ['/user', '/fo', 'csv', '/nh'], { encoding: 'utf8', windowsHide: true }).trim();
  const sid = linha.split(',').at(-1)?.replace(/"/g, '');
  if (!sid?.startsWith('S-')) throw new Error('SID do usuário não encontrado');
  return `*${sid}`;
}

/** Nega a listagem da pasta ao usuário atual (ACL de teste). `restaurar` tira a negação e pode ser chamada mais de uma vez. */
export function negarLeitura(pasta: string): { restaurar(): void } {
  const regra = regraDoUsuario();
  execFileSync(ICACLS, [pasta, '/deny', `${regra}:(RD)`], { windowsHide: true, stdio: 'ignore' });
  return {
    restaurar() {
      // Sem negação aplicada, /remove:d não muda nada.
      execFileSync(ICACLS, [pasta, '/remove:d', regra], { windowsHide: true, stdio: 'ignore' });
    },
  };
}

/** Caminho entre aspas simples para o PowerShell. */
export const emAspasDoPwsh = (texto: string): string => `'${texto.replaceAll("'", "''")}'`;

/**
 * Roda um comando do PowerShell num terminal do Mimic (o terminal de teste da ponte, que abre o `pwsh` com estes argumentos),
 * como a pessoa faria pelo terminal. Não espera o comando: quem chama espera o efeito no disco.
 */
export async function rodarNoTerminal(janela: Page, comando: string): Promise<void> {
  await janela.waitForFunction(() => window.mimicTeste?.registrada() === true);
  await janela.evaluate((a) => window.mimicTeste!.criarTerminal(a), ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', comando]);
}

/**
 * Espera a condição no disco valer (conferida a cada 10 ms) e devolve o instante em que ela foi vista: o ponto de partida da
 * medição "aparece em até 2 s" (CA-02.3, CA-C.4).
 */
export async function quandoNoDisco(condicao: () => boolean, prazoMs = 15_000): Promise<number> {
  const limite = Date.now() + prazoMs;
  while (!condicao()) {
    if (Date.now() > limite) throw new Error('a mudança não chegou ao disco no prazo');
    await new Promise((r) => setTimeout(r, 10));
  }
  return Date.now();
}

/**
 * Prova de ausência por uma janela de observação: confere a cada quadro, durante `ms`, que o locator não tem nenhum elemento.
 * Usado só onde não existe evento a esperar (observador que falha ou que está mudo): `ms` é o prazo do próprio critério.
 */
export async function continuaAusente(alvo: Locator, ms: number): Promise<void> {
  const limite = Date.now() + ms;
  while (Date.now() < limite) {
    expect(await alvo.count()).toBe(0);
    await alvo.page().evaluate(() => new Promise((r) => requestAnimationFrame(r)));
  }
}

/** Espera o elemento com o foco ter este `data-foco`. */
export async function esperarFoco(janela: Page, dataFoco: string): Promise<void> {
  await expect.poll(() => focoAtual(janela)).toBe(dataFoco);
}
