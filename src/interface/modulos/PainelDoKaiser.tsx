import { perguntaAoKaiser, sugestoesDoKaiser } from '../kaiser/kaiser';
import { CoroaDoKaiser } from '../kaiser/CoroaDoKaiser';
import { moduloAtivo, type IdDoModulo } from './modulos';

// Protótipo de interface (D-262): o painel do Kaiser na barra lateral. As sugestões proativas são dados de exemplo; perguntar
// é real (abre o diálogo do Kaiser, que roda o `claude` num terminal do projeto, à vista).

type Tom = 'erro' | 'aviso' | 'pc' | 'ok';

interface Sugestao {
  tom: Tom;
  titulo: string;
  detalhe: string;
  acao: string;
  /** Pergunta que vai preenchida no diálogo. */
  pergunta: string;
  relativo?: string;
  /** Módulo que ajuda a conferir antes (ex.: o code review). */
  modulo?: IdDoModulo;
}

const SUGESTOES: readonly Sugestao[] = [
  { tom: 'erro', titulo: '3 problemas em app.service.ts', detalhe: '2 erros de tipo e 1 import sem uso', acao: 'Corrigir', pergunta: 'Corrija os problemas apontados pelo TypeScript e pelo ESLint neste arquivo', relativo: 'src\\app.service.ts' },
  { tom: 'aviso', titulo: '4 arquivos alterados sem commit', detalhe: 'homolog · 568 commits atrás da origem', acao: 'Fazer commit', pergunta: 'Revise as alterações não commitadas, separe em commits pequenos e escreva as mensagens' },
  { tom: 'pc', titulo: 'PR 482 espera a sua revisão', detalhe: 'feat: extrato paginado · +412 −88', acao: 'Revisar', pergunta: 'Revise a PR 482 em duas passadas e aponte cada achado com arquivo:linha', modulo: 'revisao' },
  { tom: 'erro', titulo: 'Alarme 5xx em api-prod', detalhe: 'CloudWatch · 37 erros nos últimos 15 min', acao: 'Investigar', pergunta: 'Investigue o pico de 5xx em api-prod nos últimos 15 minutos e proponha a correção', modulo: 'aws' },
];

const SESSOES = [
  { titulo: 'Refatorar o módulo de auth', detalhe: 'há 12 min · rodando', tom: 'pc' as Tom },
  { titulo: 'Testes do extrato', detalhe: 'há 1 h · 14 arquivos', tom: 'ok' as Tom },
  { titulo: 'Refinamento TASK-2231', detalhe: 'ontem', tom: 'ok' as Tom },
];

export function PainelDoKaiser({ projetoId }: { projetoId: string }) {
  const perguntar = (pergunta?: string, relativo?: string) => perguntaAoKaiser.abrir({ projetoId, relativo, pergunta });
  return (
    <div className="kaiser-painel">
      <section className="kaiser-heroi" aria-label="Kaiser">
        <div className="kaiser-heroi__marca">
          <CoroaDoKaiser tamanho={30} />
        </div>
        <div className="kaiser-heroi__textos">
          <strong className="kaiser-heroi__nome">Kaiser</strong>
          <span className="kaiser-heroi__estado">
            <span className="kaiser-heroi__pulso" aria-hidden="true" />
            pronto, às suas ordens
          </span>
        </div>
      </section>

      <button type="button" className="kaiser-campo" onClick={() => perguntar()}>
        <span className="kaiser-campo__texto">Peça qualquer coisa ao Kaiser…</span>
        <kbd className="kaiser-campo__atalho">Ctrl I</kbd>
      </button>

      <h3 className="kaiser-painel__titulo">
        O Kaiser sugere <span className="kaiser-painel__contagem">{SUGESTOES.length}</span>
      </h3>
      <ul className="kaiser-sugestoes">
        {SUGESTOES.map((s) => (
          <li key={s.titulo} className="kaiser-sugestao" data-tom={s.tom}>
            <span className="kaiser-sugestao__textos">
              <span className="kaiser-sugestao__titulo">{s.titulo}</span>
              <span className="kaiser-sugestao__detalhe">{s.detalhe}</span>
            </span>
            <span className="kaiser-sugestao__acoes">
              {s.modulo && (
                <button type="button" className="kaiser-sugestao__ver" onClick={() => moduloAtivo.definir(s.modulo!)}>
                  Ver
                </button>
              )}
              <button type="button" className="kaiser-sugestao__acao" onClick={() => perguntar(s.pergunta, s.relativo)}>
                {s.acao}
              </button>
            </span>
          </li>
        ))}
      </ul>

      <h3 className="kaiser-painel__titulo">Atalhos do projeto</h3>
      <div className="kaiser-atalhos">
        {sugestoesDoKaiser({ projetoId }, false).map((s) => (
          <button key={s} type="button" className="sugestao-kaiser" onClick={() => perguntar(s)}>
            {s}
          </button>
        ))}
      </div>

      <h3 className="kaiser-painel__titulo">Sessões recentes</h3>
      <ul className="kaiser-sessoes">
        {SESSOES.map((s) => (
          <li key={s.titulo}>
            <button type="button" className="kaiser-sessao" onClick={() => moduloAtivo.definir('agentes')}>
              <span className="kaiser-sessao__ponto" data-tom={s.tom} aria-hidden="true" />
              <span className="kaiser-sessao__titulo">{s.titulo}</span>
              <span className="kaiser-sessao__detalhe">{s.detalhe}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
