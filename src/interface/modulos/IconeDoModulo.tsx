import { CoroaDoKaiser } from '../kaiser/CoroaDoKaiser';
import type { IdDoModulo } from './modulos';

/** Ícones de traço (24×24, 1,6 px), desenhados para o protótipo; herdam a cor do texto. */
const TRACOS: Record<Exclude<IdDoModulo, 'kaiser'>, string[]> = {
  arquivos: ['M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z', 'M14 3v5h5', 'M9 13h6', 'M9 17h4'],
  agentes: ['M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1', 'M16 3.1a4 4 0 0 1 0 7.8', 'M19 14.3a6 6 0 0 1 3 5.2v1.5'],
  automacoes: ['M13 2 4 14h7l-1 8 9-12h-7z'],
  revisao: ['M6 3a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z', 'M6 8v13', 'M18 16a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z', 'M18 16V9a3 3 0 0 0-3-3h-4', 'm13 3-3 3 3 3'],
  banco: ['M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3z', 'M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6', 'M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6'],
  aws: ['M7 18a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.4-1.6A4.5 4.5 0 0 1 17.5 18z', 'M7 13.5h2.5l1.5-3 2 5 1.5-2H17'],
  skills: ['M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z', 'M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5', 'm12 7 .9 1.8 1.9.3-1.4 1.3.4 1.9-1.8-1-1.8 1 .4-1.9-1.4-1.3 1.9-.3z'],
  consumo: ['M12 14 15.5 9.5', 'M3.5 17a9 9 0 1 1 17 0', 'M12 14a.5.5 0 1 0 0 .01'],
  integracoes: ['M4 4h6v6H4z', 'M14 4h6v6h-6z', 'M4 14h6v6H4z', 'M17 14v6', 'M14 17h6'],
};

export function IconeDoModulo({ id, tamanho = 22 }: { id: IdDoModulo; tamanho?: number }) {
  if (id === 'kaiser') return <CoroaDoKaiser tamanho={tamanho} />;
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {TRACOS[id].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

/** Ícones pequenos das ações dos painéis. */
const ACOES = {
  mais: ['M12 5v14', 'M5 12h14'],
  atualizar: ['M20 11a8 8 0 1 0-2.3 5.7', 'M20 4v7h-7'],
  filtro: ['M4 5h16l-6 8v6l-4-2v-4z'],
  play: ['M7 4v16l13-8z'],
  link: ['M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1', 'M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'],
  copiar: ['M9 9h11v11H9z', 'M5 15H4V4h11v1'],
  seta: ['m9 6 6 6-6 6'],
} as const;

export type IdDaAcao = keyof typeof ACOES;

export function IconeDaAcao({ id, tamanho = 16 }: { id: IdDaAcao; tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {ACOES[id].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
