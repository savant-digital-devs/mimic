import type { ReactNode } from 'react';
import { moduloAtivo, type IdDoModulo } from './modulos';

// Protótipo de interface (D-254): itens a mais na barra de status, com dados de exemplo, só em `npm run dev`. Cada um leva
// ao módulo dele na barra lateral.

function Item({ modulo, tom, rotulo, children }: { modulo: IdDoModulo; tom?: 'ok' | 'aviso' | 'erro' | 'rodando'; rotulo: string; children: ReactNode }) {
  return (
    <button type="button" className="status-extra" data-tom={tom} aria-label={rotulo} title={rotulo} onClick={() => moduloAtivo.definir(modulo)}>
      {children}
    </button>
  );
}

function Svg({ d }: { d: readonly string[] }) {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {d.map((p) => (
        <path key={p} d={p} />
      ))}
    </svg>
  );
}

/** O miolo da barra: agentes, Kaiser, automações e alarmes. */
export function ExtrasDeExemplo() {
  return (
    <div className="status-extras">
      <Item modulo="agentes" tom="aviso" rotulo="2 agentes rodando, 1 aguarda você">
        <span className="status-extra__ponto status-extra__ponto--rodando" aria-hidden="true" />2 agentes · 1 aguarda você
      </Item>
      <Item modulo="integracoes" rotulo="Kaiser: conta 2 de 3, 62% do limite da semana">
        <span className="status-extra__k" aria-hidden="true">
          K
        </span>
        conta 2 · 62%
        <span className="status-extra__medidor" aria-hidden="true">
          <span className="status-extra__medidor-cheio" />
        </span>
      </Item>
      <Item modulo="automacoes" tom="ok" rotulo="Automação: testes ao fazer push passaram há 20 minutos">
        <Svg d={['M13 2 4 14h7l-1 8 9-12h-7z']} />
        testes ok · 20 min
      </Item>
      <Item modulo="aws" tom="erro" rotulo="1 alarme do CloudWatch em ALARM">
        <Svg d={['M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z', 'M12 9v4', 'M12 17h.01']} />1 alarme
      </Item>
    </div>
  );
}

/** Sino de notificações, no fim da barra. */
export function NotificacoesDeExemplo() {
  return (
    <Item modulo="agentes" rotulo="3 notificações">
      <Svg d={['M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9', 'M10.3 21a1.9 1.9 0 0 0 3.4 0']} />
      <span className="status-extra__selo">3</span>
    </Item>
  );
}
