import { useEffect, useRef, useState } from 'react';
import { moduloAtivo, type IdDoModulo } from './modulos';
import { NotificacaoDeRevisao, notificacoesDeRevisao } from './NotificacaoDeRevisao';

// Protótipo de interface (D-266): o sino de notificações na barra de título (pedido de 2026-11-24: sai do rodapé). Dados de
// exemplo; cada aviso leva ao módulo de onde veio.

interface Aviso {
  id: number;
  titulo: string;
  detalhe: string;
  quando: string;
  modulo: IdDoModulo;
  tom: 'pc' | 'ok' | 'erro';
}

const AVISOS: readonly Aviso[] = [
  { id: 1, titulo: 'Rollo respondeu sua revisão', detalhe: 'PR 482 · 3 respostas', quando: 'agora', modulo: 'revisao', tom: 'pc' },
  { id: 2, titulo: 'Code review das 8h terminou', detalhe: '4 PRs revisadas · 2 pedem mudança', quando: 'há 1 h', modulo: 'automacoes', tom: 'ok' },
  { id: 3, titulo: 'Alarme api-5xx-alto', detalhe: 'CloudWatch · em alarme há 6 min', quando: 'há 6 min', modulo: 'aws', tom: 'erro' },
];

export function SinoDeNotificacoes() {
  const [aberto, setAberto] = useState(false);
  const [lidos, setLidos] = useState<ReadonlySet<number>>(new Set());
  const caixa = useRef<HTMLDivElement>(null);
  const naoLidos = AVISOS.filter((a) => !lidos.has(a.id)).length;

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => {
      if (caixa.current && e.target instanceof Node && !caixa.current.contains(e.target)) setAberto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAberto(false);
    };
    window.addEventListener('mousedown', fora);
    window.addEventListener('keydown', tecla);
    return () => {
      window.removeEventListener('mousedown', fora);
      window.removeEventListener('keydown', tecla);
    };
  }, [aberto]);

  return (
    <div ref={caixa} className="sino sem-arrasto">
      <button type="button" className="sino__botao" aria-expanded={aberto} aria-label={`Notificações${naoLidos > 0 ? `, ${naoLidos} não lidas` : ''}`} title="Notificações" onClick={() => setAberto(!aberto)}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" />
        </svg>
        {naoLidos > 0 && (
          <span className="sino__selo" aria-hidden="true">
            {naoLidos}
          </span>
        )}
      </button>
      {aberto && (
        <div className="sino__lista" role="dialog" aria-label="Notificações">
          <header className="sino__topo">
            <span>Notificações</span>
            <button type="button" className="sino__ler" onClick={() => setLidos(new Set(AVISOS.map((a) => a.id)))}>
              Marcar como lidas
            </button>
          </header>
          {AVISOS.map((a) => (
            <button
              key={a.id}
              type="button"
              className="sino__aviso"
              data-tom={a.tom}
              data-lido={lidos.has(a.id)}
              onClick={() => {
                setLidos(new Set([...lidos, a.id]));
                setAberto(false);
                // A resposta a uma revisão minha toca o aviso e pergunta: ver as respostas ou seguir no automático.
                if (a.modulo === 'revisao') notificacoesDeRevisao.mostrar();
                else moduloAtivo.definir(a.modulo);
              }}
            >
              <span className="sino__ponto" aria-hidden="true" />
              <span className="sino__textos">
                <span className="sino__titulo">{a.titulo}</span>
                <span className="sino__detalhe">{a.detalhe}</span>
              </span>
              <span className="sino__quando">{a.quando}</span>
            </button>
          ))}
          <p className="sino__exemplo">exemplo</p>
        </div>
      )}
      <NotificacaoDeRevisao
        aoVer={() => {
          notificacoesDeRevisao.fechar();
          moduloAtivo.definir('revisao');
        }}
        aoAutomatizar={() => notificacoesDeRevisao.fechar()}
        aoFechar={() => notificacoesDeRevisao.fechar()}
      />
    </div>
  );
}
