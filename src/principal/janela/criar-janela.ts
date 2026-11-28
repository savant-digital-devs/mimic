import { join } from 'node:path';
import { BrowserWindow, Menu, nativeImage, screen, type Display } from 'electron';
import type { Janela } from '../dados/esquemas';
import { posicaoVisivel } from '../dados/posicao-da-janela';
import { sobreposicaoDaBarraDeTitulo } from './barra-de-titulo';
import { enderecoDesenvolvimento } from './endereco-desenvolvimento';
import { tituloDaJanela } from '../../compartilhado/textos';

/** Recarregar e ferramentas de desenvolvedor: só no artefato de teste ou com o aplicativo não empacotado. */
const ferramentasDeDesenvolvimento = __MIMIC_TESTE__ || __MIMIC_DEV__;

/** Ícone do aplicativo (D-073), copiado para recursos/ ao lado do build pelo script de build. */
const CAMINHO_DO_ICONE = join(__dirname, '../recursos/mimic.ico');

export const RAIZ_DA_INTERFACE = join(__dirname, '../interface');

/** O que a janela guarda de si: lido na partida e atualizado quando ela se move, muda de tamanho ou maximiza. */
export interface EstadoDaJanela {
  salvo: Janela;
  guardar(fn: (anterior: Janela) => Janela): void;
}

/** Cria a janela principal: isolada, sem Node na interface, com a interface vinda de app://bundle/. */
export function criarJanela(estado?: EstadoDaJanela): BrowserWindow {
  Menu.setApplicationMenu(
    ferramentasDeDesenvolvimento
      ? Menu.buildFromTemplate([{ label: 'Desenvolvimento', submenu: [{ role: 'reload' }, { role: 'toggleDevTools' }] }])
      : null,
  );

  const icone = nativeImage.createFromPath(CAMINHO_DO_ICONE);
  const salvo = estado?.salvo;
  // Posição guardada só vale se a janela aparece em algum monitor; senão abre centralizada no principal (R-06.5, CA-06.2).
  // O principal vai na frente da lista: `getAllDisplays` não promete ordem, e `posicaoVisivel` centraliza no primeiro.
  const principal = screen.getPrimaryDisplay();
  const areaDe = (d: Display) => ({ x: d.workArea.x, y: d.workArea.y, largura: d.workArea.width, altura: d.workArea.height });
  const monitores = [principal, ...screen.getAllDisplays().filter((d) => d.id !== principal.id)].map(areaDe);
  const posicao = salvo ? posicaoVisivel(salvo, monitores) : undefined;
  // Recentralizada (o monitor gravado não existe mais), a janela também não pode ser maior que o monitor em que vai abrir.
  const recentralizada = salvo !== undefined && posicao !== undefined && (posicao.x !== salvo.x || posicao.y !== salvo.y);
  const largura = salvo?.largura ?? 1280;
  const altura = salvo?.altura ?? 800;
  const janela = new BrowserWindow({
    ...(icone.isEmpty() ? {} : { icon: icone }),
    width: recentralizada ? Math.min(largura, Math.max(800, principal.workArea.width)) : largura,
    height: recentralizada ? Math.min(altura, Math.max(500, principal.workArea.height)) : altura,
    ...(posicao ?? {}),
    minWidth: 800,
    minHeight: 500,
    // F-17 (R-17.3): "Mimic Labs" até a interface pôr o título do caso (projeto, item ou workspace), que o Electron repassa à janela.
    title: tituloDaJanela(null, null, null),
    show: false,
    // Sem barra de menus visível, nem pelo Alt: o menu de desenvolvimento (artefato de teste e dev) só vale pelos atalhos.
    // Com `autoHideMenuBar` o Alt mostraria a barra por baixo da barra de título própria e deslocaria a interface.
    autoHideMenuBar: false,
    // Barra de título própria (R-06.4, D-123): sem a moldura nativa em cima, com os controles do sistema (minimizar,
    // maximizar, fechar e o menu de encaixe) desenhados sobre a área da interface. Começa neutra; o principal troca a cor
    // pelo projeto ativo com `aplicarCorDaBarraDeTitulo`. Em tela cheia o Electron esconde a sobreposição.
    titleBarStyle: 'hidden',
    titleBarOverlay: sobreposicaoDaBarraDeTitulo(null, 'padrao'),
    webPreferences: {
      preload: join(__dirname, '../preload/index.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webviewTag: false,
      // Minimizada ou oculta, a janela continua processando a saída dos terminais: com a limitação ligada o Chromium
      // atrasa os temporizadores do xterm, a confirmação de leitura não sai e a contrapressão deixa o terminal parado.
      backgroundThrottling: false,
      devTools: ferramentasDeDesenvolvimento,
    },
  });
  janela.setMenuBarVisibility(false);
  if (salvo?.maximizada) janela.maximize();
  janela.once('ready-to-show', () => janela.show());

  if (estado) {
    const registrar = () => {
      if (janela.isDestroyed() || janela.isMinimized()) return;
      const maximizada = janela.isMaximized();
      // Maximizada ou em tela cheia, o retângulo guardado é o da janela normal.
      const { x, y, width, height } = janela.getNormalBounds();
      estado.guardar((anterior) => ({ ...anterior, x, y, largura: width, altura: height, maximizada }));
    };
    janela.on('resize', registrar);
    janela.on('move', registrar);
    janela.on('maximize', registrar);
    janela.on('unmaximize', registrar);
    janela.on('close', registrar);
  }

  janela.loadURL(enderecoDesenvolvimento() ?? 'app://bundle/index.html').catch((erro: unknown) => {
    // Navegação interrompida (ERR_ABORTED) acontece ao fechar a janela durante a carga; o resto é falha real.
    if ((erro as { code?: string }).code !== 'ERR_ABORTED') console.error('Falha ao carregar a interface:', erro);
  });
  return janela;
}
