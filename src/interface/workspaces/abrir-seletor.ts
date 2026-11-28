// Quem abre o seletor de projetos (F-17, R-17.3, R-17.4) e as configurações de um projeto abertas por ele. Ctrl+Shift+O e o
// clique no nome do projeto na barra de título pedem o seletor: abre o do explorador quando ele está na tela; senão (árvore
// escondida, módulo na tela, projeto indisponível) abre o flutuante, sob a barra de título. As configurações do projeto ficam
// aqui, e não no seletor, porque o flutuante sai da tela quando elas abrem.

/** O seletor do explorador: abre a lista e foca, ou devolve `false` quando não está na tela. */
export type AbrirNoExplorador = (origem: HTMLElement | null) => boolean;

export interface EstadoDoFlutuante {
  aberto: boolean;
  /** Quem tinha o foco antes do pedido: recebe-o de volta quando o flutuante fecha sem escolha que mova o foco. */
  origem: HTMLElement | null;
}

export interface ConfiguracoesAbertas {
  projetoId: string;
  /** Para onde o foco volta ao fechar (o "⋯" ou o seletor de onde vieram), se ainda estiver na tela. */
  origem: HTMLElement | null;
}

function observavel<T>(inicial: T) {
  let valor = inicial;
  const ouvintes = new Set<() => void>();
  return {
    obter: (): T => valor,
    definir(novo: T): void {
      if (Object.is(novo, valor)) return;
      valor = novo;
      for (const ouvinte of [...ouvintes]) ouvinte();
    },
    assinar(ouvinte: () => void): () => void {
      ouvintes.add(ouvinte);
      return () => ouvintes.delete(ouvinte);
    },
  };
}

const exploradores = new Set<AbrirNoExplorador>();
const FECHADO: EstadoDoFlutuante = { aberto: false, origem: null };
const flutuante = observavel<EstadoDoFlutuante>(FECHADO);
const configuracoes = observavel<ConfiguracoesAbertas | null>(null);

const focoAtual = (): HTMLElement | null => (document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null);

export const seletorDeProjetos = {
  /** O seletor do explorador se registra enquanto está montado. */
  registrarNoExplorador(abrir: AbrirNoExplorador): () => void {
    exploradores.add(abrir);
    return () => exploradores.delete(abrir);
  },
  /** Ctrl+Shift+O e o nome do projeto na barra de título. */
  abrir(): void {
    const origem = focoAtual();
    for (const abrir of exploradores) if (abrir(origem)) return;
    flutuante.definir({ aberto: true, origem });
  },
  flutuante: {
    obter: flutuante.obter,
    assinar: flutuante.assinar,
    fechar(): void {
      flutuante.definir(FECHADO);
    },
  },
  configuracoes: {
    obter: configuracoes.obter,
    assinar: configuracoes.assinar,
    abrir(projetoId: string, origem: HTMLElement | null): void {
      configuracoes.definir({ projetoId, origem });
    },
    fechar(): void {
      configuracoes.definir(null);
    },
  },
};
