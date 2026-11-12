import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { CDPSession, Page } from '@playwright/test';
import { contraste } from '../../src/compartilhado/estilo/tokens';
import { abrirMimic, type MimicAberto } from './abrir-mimic';
import { contaComoEfeito, type MudancaResumida } from './efeito';
import { metricasDoViewport, tamanhoDoRastreio } from './viewport';

// Rastreador de telas (00-indice.md, "Fechamento de cada fatia", passo 2; plano 03, tarefa 3). Para cada estado e cada largura:
// põe a área de conteúdo no tamanho (800 × 500, 1280 × 800, 1920 × 1080, emulado por CDP, independente da tela), monta o estado (recarrega e chama `preparar`, ou reabre o Mimic
// quando o estado pede), roda o axe e as conferências de tela, e aciona cada elemento interativo: passa o mouse, foca pelo
// teclado e aciona (clique, tecla ou escolha), registrando se houve efeito (mudança no DOM, no foco, no valor ou chamada à API
// de sistema do substituto). Mudanças no terminal e nos nós que já mudavam sozinhos numa linha de base ociosa medida antes de
// acionar não contam; em região viva só conta conteúdo novo (contaComoEfeito, testes/apoio/efeito.ts); "foco saiu" só conta se o foco estava no elemento. Depois de cada acionamento que mudou o estado, monta o estado de novo. Durante o rastreio, o
// seletor de pasta substituto (quando existe) devolve null. Contraste que o axe não decide é calculado por `contraste` do
// compartilhado, nunca com cor literal daqui.

export type TipoDeAchado =
  | 'axe'
  | 'sem-nome'
  | 'sem-efeito'
  | 'sem-resposta-ao-foco'
  | 'sem-resposta-ao-mouse'
  | 'rolagem-horizontal'
  | 'texto-cortado'
  | 'erro-de-console'
  | 'violacao-de-politica';

export interface Achado {
  estado: string;
  largura: number;
  tipo: TipoDeAchado;
  alvo: string;
}

/** Um estado de tela: o nome e o roteiro que leva a janela (recém-carregada) até ele. Compatível com `EstadoMontado` do montador. */
export interface EstadoParaRastrear {
  nome: string;
  preparar(janela: Page): Promise<void>;
  /** O estado depende do processo principal (não volta com recarregar a interface): monta reabrindo o Mimic. */
  reabrir?: boolean;
}

/** A janela rastreada, com o redimensionamento real da janela e, quando dá, o jeito de reabri-la. */
export interface JanelaRastreavel {
  readonly janela: Page;
  redimensionar(largura: number, altura: number): Promise<void>;
  reabrir?(): Promise<Page>;
}

/** Alturas fixas por largura (plano 03, I17): 800 × 500, 1280 × 800, 1920 × 1080; outra largura, 16:10. */
export { ALTURAS } from './viewport';

const sessoesCdp = new WeakMap<Page, CDPSession>();
/** Emula a área de conteúdo em `largura` × `altura` px CSS pela sessão CDP da página (vale até a página fechar, inclusive ao recarregar). */
async function emularViewport(pagina: Page, largura: number, altura: number): Promise<void> {
  let sessao = sessoesCdp.get(pagina);
  if (!sessao) {
    sessao = await pagina.context().newCDPSession(pagina);
    sessoesCdp.set(pagina, sessao);
  }
  await sessao.send('Emulation.setDeviceMetricsOverride', metricasDoViewport(largura, altura));
}

const TAGS_DO_AXE = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
/** Regras do axe sobre nome acessível: o mesmo elemento acusado por `sem-nome` não é acusado de novo como `axe`. */
const REGRAS_DE_NOME = ['label', 'button-name', 'link-name', 'select-name', 'input-button-name', 'aria-input-field-name', 'aria-command-name', 'aria-toggle-field-name'];
const SELETOR_INTERATIVO = [
  'a[href]',
  'button',
  'input:not([type="hidden"])',
  'select',
  'textarea',
  'summary',
  '[contenteditable=""]',
  '[contenteditable="true"]',
  ...['button', 'link', 'menuitem', 'menuitemradio', 'menuitemcheckbox', 'tab', 'checkbox', 'radio', 'switch', 'option', 'treeitem', 'slider', 'separator', 'combobox', 'spinbutton'].map((papel) => `[role="${papel}"]`),
  '[tabindex]:not([tabindex="-1"])',
].join(', ');
/** Cursor que já é resposta ao mouse (o controle mostra que é acionável). */
const CURSORES_DE_RESPOSTA = ['pointer', 'text', 'grab', 'move', 'col-resize', 'row-resize', 'ew-resize', 'ns-resize', 'e-resize', 'w-resize', 'n-resize', 's-resize'];
const ESPERA_DO_EFEITO_MS = 300;

let fonteDoAxe: string | null = null;
const axe = (): string => (fonteDoAxe ??= readFileSync(resolve('node_modules', 'axe-core', 'axe.min.js'), 'utf8'));

// ---------------------------------------------------------------------------------------------------------------------------
// Apoio dentro da página (instalado a cada documento novo; roda no mundo da página, fora da política de conteúdo).

interface ApoioNaPagina {
  interativos(): Element[];
  descritor(el: Element): string;
  nome(el: Element): string;
  estilo(el: Element): string;
  observar(): void;
  /** Encerra a observação ociosa e guarda os nós que mudaram sozinhos (não contam como efeito depois). */
  linhaDeBase(): void;
  /** Encerra a observação e devolve as mudanças resumidas (a decisão é de `contaComoEfeito`, fora da página). */
  mutacoes(): MudancaResumida[];
}
type JanelaComApoio = { __rastreador?: ApoioNaPagina; axe?: { run(contexto: unknown, opcoes: unknown): Promise<ResultadoDoAxe> } };
interface NoDoAxe {
  target: string[];
  any: Array<{ data?: { fgColor?: string; bgColor?: string; expectedContrastRatio?: string } | null }>;
}
interface ResultadoDoAxe {
  violations: Array<{ id: string; nodes: NoDoAxe[] }>;
  incomplete: Array<{ id: string; nodes: NoDoAxe[] }>;
}

function instalarApoio(seletor: string): void {
  const w = window as unknown as JanelaComApoio;
  if (w.__rastreador) return;
  const texto = (el: Element): string => (el.textContent ?? '').replace(/\s+/g, ' ').trim();
  const visivel = (el: Element): boolean => {
    if (el.closest('[inert], .xterm, [aria-hidden="true"]')) return false;
    const caixa = el.getBoundingClientRect();
    if (caixa.width === 0 || caixa.height === 0) return false;
    const estilo = getComputedStyle(el);
    return estilo.visibility !== 'hidden' && estilo.display !== 'none';
  };
  const desabilitado = (el: Element): boolean => (el as HTMLButtonElement).disabled === true || el.getAttribute('aria-disabled') === 'true';
  const descritor = (el: Element): string => {
    const papel = el.getAttribute('role');
    const rotulo = (el.getAttribute('aria-label') ?? texto(el)).slice(0, 60);
    return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${papel ? `[role=${papel}]` : ''}${rotulo ? ` "${rotulo}"` : ''}`;
  };
  const nome = (el: Element): string => {
    const porIds = (ids: string): string =>
      ids
        .split(/\s+/)
        .map((id) => (id ? (document.getElementById(id)?.textContent ?? '') : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
    const rotuladoPor = el.getAttribute('aria-labelledby');
    if (rotuladoPor && porIds(rotuladoPor)) return porIds(rotuladoPor);
    const rotulo = el.getAttribute('aria-label')?.trim();
    if (rotulo) return rotulo;
    if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) {
      const dosRotulos = [...(el.labels ?? [])].map(texto).join(' ').trim();
      if (dosRotulos) return dosRotulos;
      if (el instanceof HTMLInputElement && ['button', 'submit', 'reset'].includes(el.type) && el.value) return el.value;
      if (el instanceof HTMLInputElement && el.type === 'image') return el.alt;
      return el.getAttribute('title')?.trim() ?? '';
    }
    const doConteudo = texto(el) || [...el.querySelectorAll('img[alt], svg[aria-label]')].map((i) => i.getAttribute('alt') ?? i.getAttribute('aria-label') ?? '').join(' ').trim();
    return doConteudo || (el.getAttribute('title')?.trim() ?? '');
  };
  const PROPRIEDADES = ['outline-style', 'outline-width', 'outline-color', 'box-shadow', 'border-top-color', 'border-bottom-color', 'background-color', 'color', 'text-decoration-line', 'opacity', 'transform'];
  const estilo = (el: Element): string => {
    const computado = getComputedStyle(el);
    return PROPRIEDADES.map((p) => computado.getPropertyValue(p)).join('|');
  };
  // Cada mudança vai resumida para o rastreador, que decide por `contaComoEfeito` (testes/apoio/efeito.ts). `ruido` guarda os
  // alvos que já mudavam sozinhos na linha de base ociosa (relógio, indicador animado).
  const VIVAS = '[aria-live], [role="status"], [role="alert"], [role="log"], [role="timer"], [role="marquee"], [role="progressbar"]';
  const ruido = new WeakSet<Node>();
  const resumir = (registro: MutationRecord) => {
    const alvo = registro.target;
    const elemento = alvo instanceof Element ? alvo : alvo.parentElement;
    return {
      tipo: registro.type,
      noTerminal: elemento !== null && elemento.closest('.xterm') !== null,
      emRegiaoViva: elemento !== null && elemento.closest(VIVAS) !== null,
      naLinhaDeBase: ruido.has(alvo),
      acrescentouTexto: [...registro.addedNodes].some((no) => (no.textContent ?? '').trim() !== ''),
    };
  };
  let registros: MutationRecord[] = [];
  let observador: MutationObserver | null = null;
  const parar = (): MutationRecord[] => {
    const todos = [...registros, ...(observador?.takeRecords() ?? [])];
    observador?.disconnect();
    observador = null;
    registros = [];
    return todos;
  };
  w.__rastreador = {
    interativos: () => [...document.querySelectorAll(seletor)].filter((el) => visivel(el) && !desabilitado(el)),
    descritor,
    nome,
    estilo,
    observar() {
      parar();
      observador = new MutationObserver((novos) => registros.push(...novos));
      observador.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
    },
    linhaDeBase() {
      for (const registro of parar()) ruido.add(registro.target);
    },
    mutacoes: () => parar().map(resumir),
  };
}

// ---------------------------------------------------------------------------------------------------------------------------
// Rastreio

/** Rastreia `estados` em cada largura de `larguras` e devolve os achados, sem repetição. Lança se a janela não chegar ao tamanho. */
export async function rastrear(alvo: Page | JanelaRastreavel, estados: readonly EstadoParaRastrear[], larguras: readonly number[]): Promise<Achado[]> {
  const janelaRastreavel: JanelaRastreavel = 'redimensionar' in alvo ? alvo : { janela: alvo, redimensionar: async () => undefined };
  const achados = new Map<string, Achado>();
  let atual: { estado: string; largura: number } = { estado: '', largura: 0 };
  const acusar = (tipo: TipoDeAchado, alvoDoAchado: string) => {
    const achado = { ...atual, tipo, alvo: alvoDoAchado };
    achados.set(`${achado.estado}|${achado.largura}|${tipo}|${alvoDoAchado}`, achado);
  };

  // Console e política de conteúdo: ligados uma vez por página (a reabertura traz página nova).
  const ligadas = new WeakSet<Page>();
  const ligar = async (pagina: Page) => {
    if (ligadas.has(pagina)) return;
    ligadas.add(pagina);
    pagina.on('console', (mensagem) => {
      // As recusas da política de conteúdo também saem no console; ficam só como violação de política.
      if (mensagem.type() === 'error' && !mensagem.text().startsWith('Refused to')) acusar('erro-de-console', mensagem.text().slice(0, 160));
    });
    pagina.on('pageerror', (erro) => acusar('erro-de-console', erro.message.slice(0, 160)));
    await pagina.exposeFunction('__rastreadorViolacao', (texto: string) => acusar('violacao-de-politica', texto));
    await pagina.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (evento) => {
        const registrar = (window as unknown as { __rastreadorViolacao?: (texto: string) => void }).__rastreadorViolacao;
        registrar?.(`${evento.effectiveDirective} ${evento.blockedURI}`);
      });
    });
  };

  let pagina = janelaRastreavel.janela;
  await ligar(pagina);

  const redimensionar = async (largura: number) => {
    const { altura } = tamanhoDoRastreio(largura);
    // A janela real tenta o tamanho (o Windows a limita à área útil da tela: 1920 × 1080 não cabe num 1080p a 125%); a área de
    // conteúdo é emulada no tamanho exato, independente da tela, como o viewport do Playwright.
    await janelaRastreavel.redimensionar(largura, altura);
    await emularViewport(pagina, largura, altura);
    const inicio = Date.now();
    for (;;) {
      const tamanho = await pagina.evaluate(() => ({ largura: window.innerWidth, altura: window.innerHeight }));
      if (tamanho.largura === largura && tamanho.altura === altura) return;
      if (Date.now() - inicio > 3_000) throw new Error(`rastrear: a janela ficou em ${tamanho.largura} × ${tamanho.altura}, não em ${largura} × ${altura}.`);
      await pagina.waitForTimeout(100);
    }
  };

  const montar = async (estado: EstadoParaRastrear, largura: number) => {
    if (estado.reabrir) {
      if (!janelaRastreavel.reabrir) throw new Error(`rastrear: o estado "${estado.nome}" pede reabrir e a janela não sabe reabrir.`);
      pagina = await janelaRastreavel.reabrir();
      await ligar(pagina);
      await redimensionar(largura);
    } else {
      await pagina.reload();
    }
    await pagina.waitForLoadState('load');
    await seletorDevolveNulo(pagina);
    await estado.preparar(pagina);
    await pagina.evaluate(instalarApoio, SELETOR_INTERATIVO);
    await seletorDevolveNulo(pagina);
  };

  for (const estado of estados) {
    for (const largura of larguras) {
      atual = { estado: estado.nome, largura };
      await redimensionar(largura);
      await montar(estado, largura);
      await conferirTela(pagina, acusar);
      await acionarCadaElemento(() => pagina, acusar, () => montar(estado, largura));
    }
  }
  return [...achados.values()];
}

/** No artefato de teste com o substituto do sistema, o seletor de pasta devolve null (nada é aberto durante o rastreio). */
async function seletorDevolveNulo(pagina: Page): Promise<void> {
  await pagina.evaluate(() => {
    const sistema = (window as unknown as { mimicTeste?: { sistema?: { proximaPasta?: (caminho: string | null) => unknown } } }).mimicTeste?.sistema;
    sistema?.proximaPasta?.(null);
  });
}

/** Axe, nomes, rolagem horizontal e texto cortado. Devolve os descritores dos elementos sem nome. */
async function conferirTela(pagina: Page, acusar: (tipo: TipoDeAchado, alvo: string) => void): Promise<Set<string>> {
  const jaTemAxe = await pagina.evaluate(() => typeof (window as unknown as JanelaComApoio).axe !== 'undefined');
  if (!jaTemAxe) await pagina.evaluate(axe());
  const resultado = await pagina.evaluate(
    async ({ tags }) => {
      const w = window as unknown as Required<JanelaComApoio>;
      const apoio = w.__rastreador;
      const semNome = apoio.interativos().filter((el) => apoio.nome(el) === '').map(apoio.descritor);
      const doAxe = await w.axe.run({ exclude: [['.xterm']] }, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations', 'incomplete'] });
      const descreverAlvo = (no: NoDoAxe) => {
        const elemento = document.querySelector(no.target[0] ?? '');
        return { alvo: no.target.join(' '), descritor: elemento ? apoio.descritor(elemento) : '' };
      };
      const raiz = document.documentElement;
      const cortados = [...document.querySelectorAll('body *')]
        .filter((el) => {
          if (!(el instanceof HTMLElement) || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.closest('.xterm, [inert], [aria-hidden="true"]')) return false;
          if (![...el.childNodes].some((no) => no.nodeType === Node.TEXT_NODE && (no.textContent ?? '').trim() !== '')) return false;
          const estilo = getComputedStyle(el);
          if (!['hidden', 'clip'].includes(estilo.overflowX) || estilo.textOverflow === 'ellipsis' || estilo.display === 'none') return false;
          return el.scrollWidth > el.clientWidth + 1;
        })
        .map(apoio.descritor);
      return {
        semNome,
        violacoes: doAxe.violations.map((v) => ({ id: v.id, nos: v.nodes.map(descreverAlvo) })),
        contrasteIndeciso: doAxe.incomplete.filter((i) => i.id === 'color-contrast').flatMap((i) => i.nodes.map((no) => ({ alvo: no.target.join(' '), dados: no.any[0]?.data ?? null }))),
        rolagem: raiz.scrollWidth > raiz.clientWidth,
        cortados,
      };
    },
    { tags: TAGS_DO_AXE },
  );

  const semNome = new Set(resultado.semNome);
  for (const descritor of semNome) acusar('sem-nome', descritor);
  for (const violacao of resultado.violacoes) {
    for (const no of violacao.nos) {
      if (REGRAS_DE_NOME.includes(violacao.id) && semNome.has(no.descritor)) continue;
      acusar('axe', `${violacao.id}: ${no.alvo}`);
    }
  }
  // O axe deixa como "a conferir" o contraste que não consegue decidir sozinho; com as duas cores conhecidas, decide aqui.
  for (const { alvo, dados } of resultado.contrasteIndeciso) {
    if (!dados?.fgColor || !dados.bgColor || !/^#[0-9a-f]{6}$/i.test(dados.fgColor) || !/^#[0-9a-f]{6}$/i.test(dados.bgColor)) continue;
    const minimo = Number.parseFloat(dados.expectedContrastRatio ?? '4.5');
    if (contraste(dados.fgColor, dados.bgColor) < minimo) acusar('axe', `color-contrast: ${alvo}`);
  }
  if (resultado.rolagem) acusar('rolagem-horizontal', 'documento');
  for (const descritor of resultado.cortados) acusar('texto-cortado', descritor);
  return semNome;
}

type ModoDeAcao = 'clicar' | 'digitar' | 'escolher';

/** Passa o mouse, foca pelo teclado e aciona cada elemento interativo; monta o estado de novo depois de cada efeito. */
async function acionarCadaElemento(paginaAtual: () => Page, acusar: (tipo: TipoDeAchado, alvo: string) => void, remontar: () => Promise<void>): Promise<void> {
  const listar = () => paginaAtual().evaluate(() => (window as unknown as Required<JanelaComApoio>).__rastreador.interativos().map((el) => (window as unknown as Required<JanelaComApoio>).__rastreador.descritor(el)));
  const lista = await listar();

  for (let indice = 0; indice < lista.length; indice += 1) {
    const pagina = paginaAtual();
    const alvo = lista[indice]!;
    const preparo = await pagina.evaluate((i) => {
      const apoio = (window as unknown as Required<JanelaComApoio>).__rastreador;
      const el = apoio.interativos()[i];
      if (!el) return null;
      (document.activeElement as HTMLElement | null)?.blur?.();
      el.scrollIntoView({ block: 'center', inline: 'center' });
      const caixa = el.getBoundingClientRect();
      const tipo = el.getAttribute('type') ?? 'text';
      const digitavel = (el instanceof HTMLInputElement && ['text', 'search', 'email', 'url', 'tel', 'password', 'number'].includes(tipo)) || el instanceof HTMLTextAreaElement || (el as HTMLElement).isContentEditable;
      const modo: ModoDeAcao = digitavel ? 'digitar' : el instanceof HTMLSelectElement ? 'escolher' : 'clicar';
      return { descritor: apoio.descritor(el), x: caixa.left + caixa.width / 2, y: caixa.top + caixa.height / 2, modo, estilo: apoio.estilo(el) };
    }, indice);
    if (!preparo || preparo.descritor !== alvo) throw new Error(`rastrear: o estado não remontou igual (esperado "${alvo}" na posição ${indice}, achado "${preparo?.descritor ?? 'nada'}").`);

    // Mouse: o elemento é o que está sob o ponto e muda de aparência ou mostra cursor de ação.
    await pagina.mouse.move(0, 0);
    const antesDoMouse = await pagina.evaluate((i) => (window as unknown as Required<JanelaComApoio>).__rastreador.estilo((window as unknown as Required<JanelaComApoio>).__rastreador.interativos()[i]!), indice);
    await pagina.mouse.move(preparo.x, preparo.y);
    await pagina.waitForTimeout(50);
    const sobMouse = await pagina.evaluate(
      ({ i, x, y }) => {
        const apoio = (window as unknown as Required<JanelaComApoio>).__rastreador;
        const el = apoio.interativos()[i]!;
        const noPonto = document.elementFromPoint(x, y);
        return { alcancavel: noPonto !== null && (noPonto === el || el.contains(noPonto)), estilo: apoio.estilo(el), cursor: getComputedStyle(el).cursor };
      },
      { i: indice, x: preparo.x, y: preparo.y },
    );
    if (!sobMouse.alcancavel || (sobMouse.estilo === antesDoMouse && !CURSORES_DE_RESPOSTA.includes(sobMouse.cursor))) acusar('sem-resposta-ao-mouse', alvo);

    // Foco: pelo teclado (para valer o :focus-visible), o elemento recebe o foco e muda de aparência.
    await pagina.keyboard.press('Shift');
    const foco = await pagina.evaluate((i) => {
      const apoio = (window as unknown as Required<JanelaComApoio>).__rastreador;
      const el = apoio.interativos()[i]! as HTMLElement;
      const antes = apoio.estilo(el);
      el.focus();
      const ativo = document.activeElement;
      return { recebeu: ativo !== null && (ativo === el || el.contains(ativo)), mudou: apoio.estilo(el) !== antes };
    }, indice);
    if (!foco.recebeu || !foco.mudou) acusar('sem-resposta-ao-foco', alvo);

    // Efeito: aciona e confere DOM, foco, valor e chamadas à API de sistema do substituto.
    await seletorDevolveNulo(pagina);
    // Linha de base: o que muda sozinho na mesma janela de tempo, sem acionar nada, não conta como efeito depois.
    await pagina.evaluate(() => (window as unknown as Required<JanelaComApoio>).__rastreador.observar());
    await pagina.waitForTimeout(ESPERA_DO_EFEITO_MS);
    const antes = await pagina.evaluate((i) => {
      const apoio = (window as unknown as Required<JanelaComApoio>).__rastreador;
      apoio.linhaDeBase();
      const el = apoio.interativos()[i]!;
      const sistema = (window as unknown as { mimicTeste?: { sistema?: { chamadas?: () => unknown[] } } }).mimicTeste?.sistema;
      const ativo = document.activeElement;
      apoio.observar();
      return {
        valor: (el as HTMLInputElement).value ?? el.textContent,
        chamadas: sistema?.chamadas?.().length ?? 0,
        endereco: location.href,
        focoNoElemento: ativo !== null && (ativo === el || el.contains(ativo)),
      };
    }, indice);
    if (preparo.modo === 'digitar') await pagina.keyboard.type('a');
    else if (preparo.modo === 'escolher') await pagina.keyboard.press('ArrowDown');
    else if (sobMouse.alcancavel) await pagina.mouse.click(preparo.x, preparo.y);
    else await pagina.evaluate((i) => ((window as unknown as Required<JanelaComApoio>).__rastreador.interativos()[i] as HTMLElement).click(), indice);
    await pagina.waitForTimeout(ESPERA_DO_EFEITO_MS);

    let teveEfeito: boolean;
    try {
      const depois = await pagina.evaluate(
        ({ i, valor, chamadas, endereco, focoNoElemento }) => {
          const apoio = (window as unknown as JanelaComApoio).__rastreador;
          // Página nova (navegou ou recarregou): o apoio sumiu, o que já é efeito.
          if (!apoio || location.href !== endereco) return { efeitoDireto: true, mudancas: [] };
          const el = apoio.interativos()[i];
          const mudancas = apoio.mutacoes();
          // O elemento sumiu ou deixou de ser acionável: efeito.
          if (!el) return { efeitoDireto: true, mudancas };
          const sistema = (window as unknown as { mimicTeste?: { sistema?: { chamadas?: () => unknown[] } } }).mimicTeste?.sistema;
          const ativo = document.activeElement;
          // "Foco saiu" só conta se o foco estava no elemento antes de acionar.
          const focoSaiu = focoNoElemento && (ativo === null || (ativo !== el && !el.contains(ativo)));
          const valorMudou = ((el as HTMLInputElement).value ?? el.textContent) !== valor;
          return { efeitoDireto: focoSaiu || valorMudou || (sistema?.chamadas?.().length ?? 0) !== chamadas, mudancas };
        },
        { i: indice, ...antes },
      );
      teveEfeito = depois.efeitoDireto || depois.mudancas.some(contaComoEfeito);
    } catch {
      teveEfeito = true; // o contexto da página foi destruído pela ação: efeito
    }
    if (!teveEfeito) {
      acusar('sem-efeito', alvo);
      continue;
    }
    await remontar();
    const depois = await listar();
    if (depois.join('\n') !== lista.join('\n')) throw new Error(`rastrear: o estado não remontou igual depois de acionar "${alvo}".`);
  }
}

// ---------------------------------------------------------------------------------------------------------------------------
// Mimic

/**
 * A janela do Mimic aberta por `abrirMimic`, redimensionada pela área de conteúdo. `reabrir` fecha o Mimic atual e abre outro
 * (padrão: `abrirMimic()` com pasta de dados nova; o `preparar` do estado recria o que precisa). `atual()` é o Mimic aberto agora:
 * é ele que o teste fecha no fim.
 */
export function alvoDoMimic(mimic: MimicAberto, abrirOutro: () => Promise<MimicAberto> = () => abrirMimic()): JanelaRastreavel & { atual(): MimicAberto } {
  let atual = mimic;
  return {
    get janela() {
      return atual.janela;
    },
    atual: () => atual,
    redimensionar: async (largura, altura) => {
      await atual.app.evaluate(({ BrowserWindow }, [l, a]) => {
        const janela = BrowserWindow.getAllWindows()[0]!;
        if (janela.isMaximized()) janela.unmaximize();
        janela.setContentSize(l!, a!);
      }, [largura, altura]);
    },
    reabrir: async () => {
      await atual.fechar();
      atual = await abrirOutro();
      return atual.janela;
    },
  };
}
