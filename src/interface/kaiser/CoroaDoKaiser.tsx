import { useId } from 'react';
import './kaiser.css';

/**
 * A coroa do Kaiser (o "imperador" do Mimic): três pontas com joias, base e uma faísca. O traço é um degradê da cor do
 * projeto para o magenta, com as cores nos `stop` pelo CSS (sem estilo inline).
 */
export function CoroaDoKaiser({ tamanho = 22 }: { tamanho?: number }) {
  const id = useId();
  return (
    <svg className="coroa-kaiser" width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id} x1="3" y1="4" x2="21" y2="20" gradientUnits="userSpaceOnUse">
          <stop className="coroa-kaiser__cor-a" offset="0" />
          <stop className="coroa-kaiser__cor-b" offset="1" />
        </linearGradient>
      </defs>
      <path stroke={`url(#${id})`} d="M4 9.5 7.8 13 12 6.5l4.2 6.5L20 9.5 18.4 18H5.6z" />
      <path stroke={`url(#${id})`} d="M6 21h12" />
      <circle className="coroa-kaiser__joia" cx="12" cy="4.6" r="1.3" />
      <circle className="coroa-kaiser__joia" cx="3.6" cy="8" r="1.1" />
      <circle className="coroa-kaiser__joia" cx="20.4" cy="8" r="1.1" />
      <path className="coroa-kaiser__faisca" d="M12 12.2l.7 1.4 1.4.7-1.4.7-.7 1.4-.7-1.4-1.4-.7 1.4-.7z" />
    </svg>
  );
}
