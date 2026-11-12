import { cloneElement, useEffect, useId, useState, type ReactElement } from 'react';
import './tooltip.css';

interface Propriedades {
  texto: string;
  /** Atalho da ação, como aparece para a pessoa (`Ctrl+O`). R-06.6: a dica mostra o atalho. */
  atalho?: string;
  lado?: 'direita' | 'abaixo';
  /** Um só elemento focável; recebe `aria-describedby` apontando para a dica. */
  children: ReactElement<{ 'aria-describedby'?: string }>;
}

/**
 * Dica própria (R-06.6), nunca a nativa: abre com o mouse e com o foco, fecha ao sair, ao perder o foco e com Esc. A dica
 * fica no DOM escondida quando fechada, para o leitor de tela ler a descrição do controle a qualquer momento.
 */
export function Tooltip({ texto, atalho, lado = 'abaixo', children }: Propriedades) {
  const id = useId();
  const [aberta, setAberta] = useState(false);

  useEffect(() => {
    if (!aberta) return;
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') setAberta(false);
    };
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, [aberta]);

  return (
    <span
      className="tooltip-ancora"
      onMouseEnter={() => setAberta(true)}
      onMouseLeave={() => setAberta(false)}
      onFocus={() => setAberta(true)}
      onBlur={() => setAberta(false)}
    >
      {cloneElement(children, { 'aria-describedby': id })}
      <span role="tooltip" id={id} className={`tooltip tooltip--${lado}`} hidden={!aberta}>
        <span>{texto}</span>
        {atalho && <kbd className="atalho">{atalho}</kbd>}
      </span>
    </span>
  );
}
