import type { TitleBarOverlayOptions } from 'electron';
import { ALTURA_DA_BARRA_DE_TITULO, corDaBarraDeTitulo } from '../../compartilhado/barra-de-titulo';
import type { NomeDoTema } from '../../compartilhado/estilo/tokens';
import type { CorDeProjeto } from '../../compartilhado/projetos/cores';

// Controles da janela desenhados pelo sistema sobre a barra de título própria (R-06.4, D-123): a janela é criada com
// `titleBarStyle: 'hidden'` e esta sobreposição; minimizar, maximizar, fechar e o menu de encaixe do Windows 11 continuam
// sendo os do sistema. A cor e o tema acompanham o workspace ativo (R-17.16) pela mesma fonte da interface (`corDaBarraDeTitulo`).

/** O pedaço da janela que esta função usa (a janela do Electron serve; o teste unitário passa uma falsa). */
export interface JanelaComSobreposicao {
  isDestroyed(): boolean;
  setTitleBarOverlay(opcoes: TitleBarOverlayOptions): void;
}

/** Opções da sobreposição para a cor e o tema do workspace ativo, ou do neutro no padrão sem workspace. */
export function sobreposicaoDaBarraDeTitulo(cor: CorDeProjeto | null, tema: NomeDoTema): TitleBarOverlayOptions & { color: string; symbolColor: string; height: number } {
  const { fundo, simbolo } = corDaBarraDeTitulo(cor, tema);
  return { color: fundo, symbolColor: simbolo, height: ALTURA_DA_BARRA_DE_TITULO };
}

/**
 * Pinta os controles da janela com a cor e o tema do workspace ativo (`null` = neutro). Chamada na criação da janela e a cada
 * `projetos.mudou` (troca do workspace ativo, ou da cor ou do tema dele).
 */
export function aplicarCorDaBarraDeTitulo(janela: JanelaComSobreposicao, cor: CorDeProjeto | null, tema: NomeDoTema): void {
  if (janela.isDestroyed()) return;
  janela.setTitleBarOverlay(sobreposicaoDaBarraDeTitulo(cor, tema));
}
