import { cloneElement, useEffect, useId, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import './tooltip.css';

/** Folga mínima entre a dica fixa e as bordas de cima e de baixo da janela (px). */
const MARGEM_DA_JANELA = 8;

/**
 * D-289: ao voltar para a janela (Alt+Tab, restaurar), o navegador devolve o foco ao último controle focado e dispara o
 * `focus` dele; a dica abria sozinha e ficava aberta. Esse foco de volta não é a pessoa apontando para o controle: entre o
 * `blur` da janela e a tarefa seguinte ao `focus` dela, o foco não abre a dica.
 */
let voltandoParaAJanela = false;
if (typeof window !== 'undefined') {
  window.addEventListener('blur', () => {
    voltandoParaAJanela = true;
  });
  window.addEventListener('focus', () => {
    setTimeout(() => {
      voltandoParaAJanela = false;
    }, 0);
  });
}

interface Propriedades {
  texto: string;
  /** Linhas a mais, abaixo do texto, no tom esmaecido (o caminho e o estado do projeto na barra de projetos). */
  detalhes?: readonly string[];
  /** Atalho da ação, como aparece para a pessoa (`Ctrl+O`). R-06.6: a dica mostra o atalho. */
  atalho?: string;
  /**
   * 'acima' é para a barra de status, no pé da janela: alinhada à esquerda da âncora e com quebra de linha (nome longo).
   * 'abaixo-fim' é para âncora perto da borda direita da área (o "+" das abas de terminal): alinhada à direita da âncora.
   * 'acima-fim' é o 'acima' para o lado direito da barra de status (o nome do terminal): alinhada à direita da âncora.
   */
  lado?: 'direita' | 'abaixo' | 'acima' | 'abaixo-fim' | 'acima-fim';
  /**
   * Posição fixa na janela, calculada da âncora ao abrir (e a cada rolagem enquanto aberta): para âncora dentro de área que
   * rola, que cortaria a dica posicionada dentro dela (a lista da barra de projetos). Só com `lado="direita"`.
   */
  fixa?: boolean;
  /**
   * Descrição própria para o leitor de tela, no lugar do texto da dica (que continua visível igual). Vazia: o controle fica
   * sem descrição. Sem ela, a descrição é a própria dica.
   */
  descricao?: string;
  /** Desligada, a dica não abre (texto que só aparece quando o rótulo foi cortado, R-06.12). Padrão: ligada. */
  ativa?: boolean;
  /** Um só elemento focável; recebe `aria-describedby` apontando para a dica. */
  children: ReactElement<{ 'aria-describedby'?: string }>;
}

/**
 * Dica própria (R-06.6), nunca a nativa: abre com o mouse e com o foco, fecha ao sair, ao perder o foco e com Esc. A dica
 * fica no DOM escondida quando fechada, para o leitor de tela ler a descrição do controle a qualquer momento.
 */
export function Tooltip({ texto, detalhes, atalho, lado = 'abaixo', fixa = false, descricao, ativa = true, children }: Propriedades) {
  const id = useId();
  const idDaDescricao = useId();
  const [pedida, setPedida] = useState(false);
  const aberta = pedida && ativa;
  const ancora = useRef<HTMLSpanElement>(null);
  const dica = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!aberta) return;
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') setPedida(false);
    };
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, [aberta]);

  // Posição fixa: pelo CSSOM (`style.setProperty`, que a política de conteúdo aceita, D-123), nunca por atributo de estilo.
  useLayoutEffect(() => {
    if (!aberta || !fixa) return;
    const posicionar = () => {
      const caixa = ancora.current?.getBoundingClientRect();
      if (!caixa || !dica.current) return;
      // Centrada na âncora, mas sem passar das bordas de cima e de baixo da janela (a dica é centrada por translateY(-50%)).
      const metade = dica.current.offsetHeight / 2;
      const centro = caixa.top + caixa.height / 2;
      const y = Math.max(MARGEM_DA_JANELA + metade, Math.min(centro, window.innerHeight - MARGEM_DA_JANELA - metade));
      dica.current.style.setProperty('--tooltip-x', `${caixa.right}px`);
      dica.current.style.setProperty('--tooltip-y', `${y}px`);
    };
    posicionar();
    window.addEventListener('scroll', posicionar, true);
    window.addEventListener('resize', posicionar);
    return () => {
      window.removeEventListener('scroll', posicionar, true);
      window.removeEventListener('resize', posicionar);
    };
  }, [aberta, fixa]);

  return (
    <span
      ref={ancora}
      className="tooltip-ancora"
      onMouseEnter={() => setPedida(true)}
      onMouseLeave={() => setPedida(false)}
      onFocus={() => {
        if (!voltandoParaAJanela) setPedida(true);
      }}
      onBlur={() => setPedida(false)}
    >
      {cloneElement(children, { 'aria-describedby': descricao === undefined ? id : descricao === '' ? undefined : idDaDescricao })}
      {descricao && (
        <span id={idDaDescricao} hidden>
          {descricao}
        </span>
      )}
      <span ref={dica} role="tooltip" id={id} className={`tooltip tooltip--${lado}${fixa ? ' tooltip--fixa' : ''}`} hidden={!aberta}>
        {detalhes && detalhes.length > 0 ? (
          <span className="tooltip__linhas">
            <span>{texto}</span>
            {detalhes.map((linha, i) => (
              <span key={i} className="tooltip__detalhe">
                {linha}
              </span>
            ))}
          </span>
        ) : (
          <span>{texto}</span>
        )}
        {atalho && <kbd className="atalho">{atalho}</kbd>}
      </span>
    </span>
  );
}
