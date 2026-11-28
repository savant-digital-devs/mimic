import { useEffect, useId, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { proximoNaArmadilha } from './teclado-de-lista';
import './dialogo.css';

const FOCAVEIS = 'button, input, select, textarea, a[href], [tabindex]';

interface Propriedades {
  titulo: string;
  /** A largura do diálogo de fechamento do mockup (440 px), para listas; sem ele, a dos diálogos de pergunta (360 px). */
  largo?: boolean;
  /** Classe a mais no `<dialog>` (largura e rolagem próprias, como o "Novo workspace" de R-17.9). */
  classe?: string;
  /** Recebe o foco ao abrir; sem ele, o primeiro focável do diálogo. */
  focoInicial?: RefObject<HTMLElement | null>;
  /**
   * Para onde o foco volta ao fechar (R-06.9: a origem), perguntado na hora de fechar: a origem pode ter saído da tela
   * enquanto o diálogo estava aberto. `null`: o foco fica onde o navegador puser.
   */
  devolverFocoA(): HTMLElement | null;
  /** Esc, o `cancel` do navegador ou um botão de fechar de quem usa. O diálogo some quando quem o abriu o tira da tela. */
  aoFechar(): void;
  children: ReactNode;
}

const focaveisDe = (raiz: HTMLElement): HTMLElement[] =>
  [...raiz.querySelectorAll<HTMLElement>(FOCAVEIS)].filter((e) => e.tabIndex >= 0 && !e.matches(':disabled') && e.getClientRects().length > 0);

/**
 * Diálogo desenhado na interface (spec, "Onde as mensagens aparecem"; R-06.6): `<dialog>` aberto por `showModal()` (o resto
 * da janela fica inerte), com `role="dialog"`, `aria-modal="true"` e o título como nome acessível. Foco inicial em
 * `focoInicial`; Tab e Shift+Tab presos dentro; Esc fecha (equivale a cancelar); ao sair da tela, o foco volta à origem.
 * Enquanto aberto, as teclas não chegam aos atalhos da janela (é modal). Fica no `body` (portal).
 */
export function Dialogo({ titulo, largo, classe, focoInicial, devolverFocoA, aoFechar, children }: Propriedades) {
  const idDoTitulo = useId();
  const dialogo = useRef<HTMLDialogElement>(null);
  const fechar = useRef(aoFechar);
  fechar.current = aoFechar;
  const devolver = useRef(devolverFocoA);
  devolver.current = devolverFocoA;

  useLayoutEffect(() => {
    const elemento = dialogo.current;
    if (!elemento) return;
    if (!elemento.open) elemento.showModal();
    (focoInicial?.current ?? focaveisDe(elemento)[0] ?? elemento).focus();
    return () => {
      if (elemento.open) elemento.close();
      const origem = devolver.current();
      if (origem?.isConnected) origem.focus();
    };
    // Abre uma vez por montagem; o foco inicial é o da abertura.
  }, []);

  // `cancel` (Esc pelo navegador) e `close` sem pedido: tudo vira o mesmo pedido de fechar.
  useEffect(() => {
    const elemento = dialogo.current;
    if (!elemento) return;
    const aoCancelar = (evento: Event) => {
      evento.preventDefault();
      fechar.current();
    };
    // O `close` chega depois, em outra tarefa: se o diálogo já está aberto de novo (remontagem), não é pedido de fechar.
    const aoFecharSozinho = () => {
      if (!elemento.open) fechar.current();
    };
    elemento.addEventListener('cancel', aoCancelar);
    elemento.addEventListener('close', aoFecharSozinho);
    return () => {
      elemento.removeEventListener('cancel', aoCancelar);
      elemento.removeEventListener('close', aoFecharSozinho);
    };
  }, []);

  const aoTeclar = (evento: KeyboardEvent<HTMLDialogElement>) => {
    // Modal: nada do que se tecla aqui chega aos atalhos da janela (casca, barra de projetos).
    evento.stopPropagation();
    if (evento.key === 'Escape') {
      evento.preventDefault();
      fechar.current();
      return;
    }
    if (evento.key !== 'Tab' || evento.ctrlKey || evento.altKey || evento.metaKey) return;
    const focaveis = focaveisDe(evento.currentTarget);
    const destino = proximoNaArmadilha(focaveis.indexOf(document.activeElement as HTMLElement), focaveis.length, evento.shiftKey);
    if (destino === null) return;
    evento.preventDefault();
    focaveis[destino]?.focus();
  };

  return createPortal(
    // O <dialog> já tem o papel; `role` e `aria-modal` explícitos deixam o contrato visível aos testes e ao leitor de tela.
    // `tabIndex={-1}`: clique em área não focável do diálogo põe o foco nele (não no corpo), e as teclas continuam passando
    // pelo `onKeyDown` daqui, sem chegar aos atalhos da janela.
    <dialog ref={dialogo} role="dialog" aria-modal="true" aria-labelledby={idDoTitulo} className={['dialogo', largo ? 'dialogo--largo' : null, classe ?? null].filter((c) => c !== null).join(' ')} tabIndex={-1} onKeyDown={aoTeclar}>
      <h2 id={idDoTitulo} className="dialogo__titulo">
        {titulo}
      </h2>
      {children}
    </dialog>,
    document.body,
  );
}
