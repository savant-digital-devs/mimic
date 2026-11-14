import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { teclaDoMenu } from './teclado-de-lista';
import './menu.css';

/** Folga entre o menu e a âncora, e entre o menu e as bordas da janela (px). */
const FOLGA = 8;

export interface ItemDeMenu {
  id: string;
  rotulo: string;
}

interface Propriedades {
  /** Nome acessível do menu. */
  rotulo: string;
  itens: readonly ItemDeMenu[];
  /** De onde o menu abriu: ele aparece à direita dela, e o foco volta a ela ao fechar com Esc, Tab ou escolha. */
  ancora: HTMLElement;
  /** Abre o menu neste ponto da janela (espaço vazio da árvore), em vez de ao lado da âncora; o foco ainda volta à âncora. */
  ponto?: { x: number; y: number };
  /** Escolha por clique, Enter ou Espaço. O menu já devolveu o foco à âncora; quem abre decide o resto. */
  aoEscolher(id: string): void;
  /** O menu pediu para fechar (Esc, Tab, clique fora, foco que sai ou janela redimensionada). */
  aoFechar(): void;
}

/**
 * Menu desenhado na interface (R-07.2, nunca o nativo; o .menu do mockup e a linha "item de menu" de tokens.md): `role="menu"`
 * com `menuitem`, foco no primeiro item ao abrir, setas para cima e para baixo dando a volta, Home e End, Enter e Espaço
 * escolhem, Esc e Tab fecham devolvendo o foco à âncora (R-06.9). Clique fora, foco que sai e redimensionamento fecham sem
 * mexer no foco. Fica no `body` (portal) com posição fixa, para não ser cortado pela área que rola da âncora, e acompanha a
 * âncora quando ela rola; a posição vai em `--menu-x` e `--menu-y` pelo CSSOM (D-123, D-128), nunca por atributo de estilo.
 */
export function Menu({ rotulo, itens, ancora, ponto, aoEscolher, aoFechar }: Propriedades) {
  const px = ponto?.x;
  const py = ponto?.y;
  const menu = useRef<HTMLDivElement>(null);
  const botoes = useRef<Array<HTMLButtonElement | null>>([]);
  // As funções da hora: o efeito dos ouvintes da janela não depende delas.
  const fechar = useRef(aoFechar);
  fechar.current = aoFechar;

  // Ao lado da âncora, sem passar das bordas de cima e de baixo da janela; de novo a cada rolagem (a âncora pode estar numa
  // lista que rola, e a rolagem que a traz à vista pode chegar logo depois de abrir).
  useLayoutEffect(() => {
    const posicionar = () => {
      const elemento = menu.current;
      if (!elemento) return;
      let x: number;
      let topo: number;
      if (px !== undefined && py !== undefined) {
        // Num ponto: a posição sai do ponto, limitada às bordas da janela com a mesma folga (D-128).
        x = Math.max(FOLGA, Math.min(px, window.innerWidth - FOLGA - elemento.offsetWidth));
        topo = py;
      } else {
        const caixa = ancora.getBoundingClientRect();
        x = caixa.right + FOLGA;
        topo = caixa.top;
      }
      const y = Math.max(FOLGA, Math.min(topo, window.innerHeight - FOLGA - elemento.offsetHeight));
      elemento.style.setProperty('--menu-x', `${x}px`);
      elemento.style.setProperty('--menu-y', `${y}px`);
    };
    posicionar();
    botoes.current[0]?.focus();
    window.addEventListener('scroll', posicionar, true);
    return () => window.removeEventListener('scroll', posicionar, true);
  }, [ancora, px, py]);

  useEffect(() => {
    const dentro = (alvo: EventTarget | null) => alvo instanceof Node && menu.current?.contains(alvo) === true;
    const aoApertar = (evento: PointerEvent) => {
      if (!dentro(evento.target)) fechar.current();
    };
    const aoMudarJanela = () => fechar.current();
    document.addEventListener('pointerdown', aoApertar, true);
    window.addEventListener('resize', aoMudarJanela);
    return () => {
      document.removeEventListener('pointerdown', aoApertar, true);
      window.removeEventListener('resize', aoMudarJanela);
    };
  }, []);

  const devolverEFechar = () => {
    ancora.focus();
    aoFechar();
  };

  const escolher = (id: string) => {
    ancora.focus();
    aoEscolher(id);
  };

  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (evento.ctrlKey || evento.altKey || evento.metaKey) return;
    const atual = botoes.current.findIndex((b) => b === document.activeElement);
    const resultado = teclaDoMenu(evento.key, atual, itens.length);
    if (!resultado) return;
    evento.preventDefault();
    evento.stopPropagation();
    if (resultado.tipo === 'fechar') devolverEFechar();
    else if (resultado.tipo === 'mover') botoes.current[resultado.indice]?.focus();
    else escolher(itens[resultado.indice]!.id);
  };

  return createPortal(
    <div
      ref={menu}
      role="menu"
      aria-label={rotulo}
      tabIndex={-1}
      className="menu"
      onKeyDown={aoTeclar}
      onContextMenu={(evento) => evento.preventDefault()}
      onBlur={(evento) => {
        // O foco saiu para fora do menu (clique em outro lugar, janela perdeu o foco): fecha sem trazer o foco de volta.
        if (!(evento.relatedTarget instanceof Node) || !menu.current?.contains(evento.relatedTarget)) {
          if (evento.relatedTarget !== ancora) aoFechar();
        }
      }}
    >
      {itens.map((item, indice) => (
        <button
          key={item.id}
          ref={(botao) => {
            botoes.current[indice] = botao;
          }}
          type="button"
          role="menuitem"
          tabIndex={-1}
          className="menu__item"
          data-acao={item.id}
          onClick={() => escolher(item.id)}
          onMouseEnter={(evento) => evento.currentTarget.focus()}
        >
          {item.rotulo}
        </button>
      ))}
    </div>,
    document.body,
  );
}
