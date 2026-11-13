import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import type { ElectronApplication } from '@playwright/test';

// Entrada real do sistema (mouse por SendInput) para o grupo entrada-real (plano 03, tarefa 10; auditoria B1; regra do
// 00-indice.md). Cada ação roda o entrada-do-sistema.ps1 num `pwsh -NoProfile` próprio, que confere ANTES de cada
// entrada que a janela do Mimic é a de primeiro plano e a que está sob o ponto, e não envia nada se não for. Só roda no
// `verificar:entrega`, com a máquina ociosa, um teste por vez (projeto `entrada-real`, um trabalhador).

/** Ponto em px CSS, relativo ao canto da área de conteúdo da janela (o mesmo sistema de `getBoundingClientRect`). */
export interface Ponto {
  x: number;
  y: number;
}

/** A conferência barrou a entrada: nada foi clicado (num arrasto já começado, só o botão foi solto). */
export class EntradaRecusada extends Error {
  constructor(readonly detalhe: Record<string, unknown>) {
    super(`Entrada real recusada: a janela do Mimic não está em primeiro plano ou sob o ponto (${JSON.stringify(detalhe)}).`);
    this.name = 'EntradaRecusada';
  }
}

const SCRIPT = resolve('testes', 'apoio', 'entrada-do-sistema.ps1');

/**
 * Trava redundante com a do playwright.config.ts (D-124): sem MIMIC_ENTRADA_REAL=1, que só a etapa do verificar:entrega
 * define, nenhuma entrada real sai. Os testes do grupo chamam no `beforeAll`; `entradaDoSistema` chama de novo.
 */
export function exigirEntradaRealLiberada(): void {
  if (process.env.MIMIC_ENTRADA_REAL !== '1') {
    throw new Error('Grupo entrada-real só roda no verificar:entrega, com a máquina ociosa (MIMIC_ENTRADA_REAL=1). Nada foi enviado.');
  }
}
const PRAZO_MS = 30_000;

/** Ponto em coordenadas físicas de tela e o HWND da janela do Mimic, calculados no principal. */
interface Alvo {
  x: number;
  y: number;
  hwnd: string;
}

/**
 * Converte o ponto da página para tela: canto da área de conteúdo (DIP) + ponto × zoom, e de DIP para pixel físico pela
 * escala do monitor (`screen.dipToScreenPoint`). A janela do Mimic é a que carrega a interface (app://).
 */
async function alvo(app: ElectronApplication, ponto: Ponto): Promise<Alvo> {
  return app.evaluate(({ BrowserWindow, screen }, p) => {
    const janela = BrowserWindow.getAllWindows().find((j) => j.webContents.getURL().startsWith('app://'));
    if (!janela) throw new Error('Janela do Mimic não encontrada.');
    const conteudo = janela.getContentBounds();
    const zoom = janela.webContents.getZoomFactor();
    const fisico = screen.dipToScreenPoint({ x: conteudo.x + p.x * zoom, y: conteudo.y + p.y * zoom });
    const handle = janela.getNativeWindowHandle();
    const hwnd = handle.length >= 8 ? handle.readBigUInt64LE(0) : BigInt(handle.readUInt32LE(0));
    return { x: Math.round(fisico.x), y: Math.round(fisico.y), hwnd: hwnd.toString() };
  }, ponto);
}

function executar(acao: string, destino: Alvo, extras: string[] = []): Record<string, unknown> {
  const resultado = spawnSync(
    'pwsh',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', SCRIPT, '-Acao', acao, '-Hwnd', destino.hwnd, '-X', String(destino.x), '-Y', String(destino.y), ...extras],
    { encoding: 'utf8', timeout: PRAZO_MS, windowsHide: true },
  );
  if (resultado.error) throw resultado.error;
  const ultima = resultado.stdout.trim().split(/\r?\n/).pop() ?? '';
  let dados: Record<string, unknown>;
  try {
    dados = JSON.parse(ultima) as Record<string, unknown>;
  } catch {
    dados = { saida: resultado.stdout, erro: resultado.stderr };
  }
  if (resultado.status === 3) throw new EntradaRecusada(dados);
  if (resultado.status === 2) throw new Error(`entrada-do-sistema.ps1 (${acao}) recusou o preparo, nada foi enviado: ${JSON.stringify(dados)}`);
  if (resultado.status !== 0) throw new Error(`entrada-do-sistema.ps1 (${acao}) saiu com ${resultado.status}: ${resultado.stderr || resultado.stdout}`);
  return dados;
}

export interface EntradaDoSistema {
  mover(ponto: Ponto): Promise<void>;
  clicar(ponto: Ponto): Promise<void>;
  duploClique(ponto: Ponto): Promise<void>;
  /** Aperta em `de`, move em passos até `ate` e solta. Durante o arrasto, perder o primeiro plano solta o botão e lança. */
  arrastar(de: Ponto, ate: Ponto): Promise<void>;
  /**
   * Troca o layout de teclado da janela do Mimic (KLID; padrão ABNT2, `00010416`, que tem de estar instalado na sessão), aperta
   * AltGr + a tecla virtual `vk` (padrão 0x32, o "2") e volta o layout anterior, sempre (também quando a conferência recusa ou o
   * envio falha); um layout que não estava carregado é descarregado no fim. Se o layout já era o pedido, nada é trocado. A
   * conferência usa `ponto` (o elemento com foco). Devolve os layouts (HKL em hexadecimal); se o anterior não voltou, lança.
   */
  altGrTecla(ponto: Ponto, opcoes?: { layout?: string; vk?: number }): Promise<{ layoutAnterior: string; layoutPedido: string; layoutAtivo: string; layoutDepois: string }>;
  /** Põe a janela do Mimic na frente e espera o Windows confirmar que ela é a de primeiro plano (sem enviar entrada). */
  trazerParaFrente(): Promise<void>;
}

export function entradaDoSistema(app: ElectronApplication): EntradaDoSistema {
  exigirEntradaRealLiberada();
  return {
    async mover(ponto) {
      executar('mover', await alvo(app, ponto));
    },
    async clicar(ponto) {
      executar('clicar', await alvo(app, ponto));
    },
    async duploClique(ponto) {
      executar('duploClique', await alvo(app, ponto));
    },
    async arrastar(de, ate) {
      const inicio = await alvo(app, de);
      const fim = await alvo(app, ate);
      executar('arrastar', inicio, ['-X2', String(fim.x), '-Y2', String(fim.y)]);
    },
    async altGrTecla(ponto, opcoes = {}) {
      const dados = executar('altGrTecla', await alvo(app, ponto), ['-Layout', opcoes.layout ?? '00010416', '-Vk', String(opcoes.vk ?? 0x32)]);
      return { layoutAnterior: String(dados['layoutAnterior']), layoutPedido: String(dados['layoutPedido']), layoutAtivo: String(dados['layoutAtivo']), layoutDepois: String(dados['layoutDepois']) };
    },
    async trazerParaFrente() {
      await app.evaluate(({ BrowserWindow }) => {
        const janela = BrowserWindow.getAllWindows().find((j) => j.webContents.getURL().startsWith('app://'));
        if (!janela) throw new Error('Janela do Mimic não encontrada.');
        if (janela.isMinimized()) janela.restore();
        janela.show();
        janela.moveTop();
        janela.focus();
      });
      const limite = Date.now() + 5_000;
      for (;;) {
        const destino = await alvo(app, { x: 1, y: 1 });
        const dados = executar('conferir', destino);
        if (String(dados['primeiroPlano']) === destino.hwnd) return;
        if (Date.now() > limite) throw new EntradaRecusada({ motivo: 'nao-veio-para-a-frente', ...dados });
        await new Promise((pronto) => setTimeout(pronto, 200));
      }
    },
  };
}

/** Retângulo da área livre da barra de título (sem os controles do sistema), em px CSS, pelo Window Controls Overlay. */
export interface AreaDaBarra {
  x: number;
  y: number;
  largura: number;
  altura: number;
  /** Largura total da página: os controles ocupam de `x + largura` até aqui, na altura da barra. */
  larguraDaPagina: number;
}

/** Centros dos três controles do sistema (minimizar, maximizar, fechar), da esquerda para a direita, em px CSS. */
export function centrosDosControles(area: AreaDaBarra): { minimizar: Ponto; maximizar: Ponto; fechar: Ponto } {
  const inicio = area.x + area.largura;
  const cada = (area.larguraDaPagina - inicio) / 3;
  const y = area.y + area.altura / 2;
  return {
    minimizar: { x: inicio + cada / 2, y },
    maximizar: { x: inicio + cada * 1.5, y },
    fechar: { x: inicio + cada * 2.5, y },
  };
}
