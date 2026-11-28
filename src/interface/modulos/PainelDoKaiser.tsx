import { useState, useSyncExternalStore } from 'react';
import { SO_ESTE_PROJETO, TODOS_OS_PROJETOS } from '../../compartilhado/textos';
import { abrirSessaoDoKaiser, conversasDoKaiser, type Conversa } from '../kaiser/conversas';
import { perguntaAoKaiser, sugestoesDoKaiser } from '../kaiser/kaiser';
import { useLoja } from '../estado/usar-loja';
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

function quando(ms: number): string {
  const minutos = Math.round((Date.now() - ms) / 60_000);
  if (minutos < 1) return 'agora';
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.round(minutos / 60);
  if (horas < 24) return `há ${horas} h`;
  const dias = Math.round(horas / 24);
  return dias === 1 ? 'ontem' : `há ${dias} dias`;
}

function estadoDaSessao(c: Conversa): { tom: Tom; rotulo: string } {
  if (c.rodando) return { tom: 'pc', rotulo: 'trabalhando' };
  const ultima = c.mensagens.at(-1);
  if (ultima?.estado === 'erro') return { tom: 'erro', rotulo: 'com erro' };
  if (ultima?.estado === 'interrompida') return { tom: 'aviso', rotulo: 'interrompida' };
  if (c.finalizada) return { tom: 'ok', rotulo: 'finalizada' };
  return { tom: 'ok', rotulo: 'aberta' };
}

/**
 * D-267: as sessões do Kaiser, de verdade. Mostra as que não foram apagadas nem finalizadas (guardadas no disco: continuam
 * depois de desligar o computador), deste projeto ou de todos os workspaces.
 */
function Sessoes({ projetoId }: { projetoId: string }) {
  const loja = useLoja();
  const conversas = conversasDoKaiser();
  const lista = useSyncExternalStore(conversas.assinar, conversas.lista);
  const projetos = useSyncExternalStore(loja.assinar, () => loja.obter().projetos.projetos);
  const [todos, setTodos] = useState(false);
  const [verFinalizadas, setVerFinalizadas] = useState(false);
  const nomeDe = (id: string) => projetos.find((p) => p.id === id)?.nome ?? 'projeto fechado';
  const doEscopo = lista.filter((c) => todos || c.projetoId === projetoId);
  const abertas = doEscopo.filter((c) => !c.finalizada);
  const finalizadas = doEscopo.filter((c) => c.finalizada);
  const mostradas = verFinalizadas ? finalizadas : abertas;

  const abrir = (c: Conversa) => {
    if (c.projetoId !== projetoId) void loja.ativar(c.projetoId);
    abrirSessaoDoKaiser(c.id);
  };

  return (
    <>
      <div className="kaiser-painel__titulo kaiser-sessoes__topo">
        <span>
          Sessões <span className="kaiser-painel__contagem">{abertas.length}</span>
        </span>
        <span className="kaiser-escopo" role="group" aria-label="Quais sessões mostrar">
          {/* D-266 alterada por F-17: "workspace" deixou de ser "projeto aberto". */}
          <button type="button" aria-pressed={!todos} onClick={() => setTodos(false)}>
            {SO_ESTE_PROJETO}
          </button>
          <button type="button" aria-pressed={todos} onClick={() => setTodos(true)}>
            {TODOS_OS_PROJETOS}
          </button>
        </span>
      </div>
      {mostradas.length === 0 ? (
        <p className="kaiser-sessoes__vazio">{verFinalizadas ? 'Nenhuma sessão finalizada.' : 'Nenhuma sessão aberta. Pergunte algo ao Kaiser para começar.'}</p>
      ) : (
        <ul className="kaiser-sessoes">
          {mostradas.map((c) => {
            const estado = estadoDaSessao(c);
            return (
              <li key={c.id} className="kaiser-sessao-linha">
                <button type="button" className="kaiser-sessao" onClick={() => abrir(c)} title={c.titulo}>
                  <span className="kaiser-sessao__ponto" data-tom={estado.tom} aria-hidden="true" />
                  <span className="kaiser-sessao__textos">
                    <span className="kaiser-sessao__titulo">{c.titulo || 'Sessão sem título'}</span>
                    <span className="kaiser-sessao__detalhe">
                      {todos && `${nomeDe(c.projetoId)} · `}
                      {estado.rotulo} · {quando(c.atualizadaEm)} · {Math.ceil(c.mensagens.length / 2)} perguntas
                    </span>
                  </span>
                </button>
                <span className="kaiser-sessao__acoes">
                  <button type="button" className="kaiser-sessao__acao" title={c.finalizada ? 'Reabrir' : 'Dar como finalizada'} aria-label={c.finalizada ? 'Reabrir sessão' : 'Dar a sessão como finalizada'} onClick={() => conversas.finalizar(c.id, !c.finalizada)}>
                    {c.finalizada ? '↺' : '✓'}
                  </button>
                  <button type="button" className="kaiser-sessao__acao kaiser-sessao__acao--apagar" title="Apagar" aria-label="Apagar sessão" onClick={() => conversas.apagar(c.id)}>
                    ×
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {(finalizadas.length > 0 || verFinalizadas) && (
        <button type="button" className="kaiser-sessoes__alternar" onClick={() => setVerFinalizadas(!verFinalizadas)}>
          {verFinalizadas ? 'Ver as abertas' : `Ver finalizadas (${finalizadas.length})`}
        </button>
      )}
    </>
  );
}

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

      <Sessoes projetoId={projetoId} />

      <h3 className="kaiser-painel__titulo">
        O Kaiser sugere <span className="kaiser-painel__contagem">{SUGESTOES.length}</span>
      </h3>
      <p className="kaiser-painel__previa">
        <span className="painel-modulo__exemplo" title="As sugestões ainda são de exemplo; perguntar ao Kaiser é real">
          Prévia · dados de exemplo
        </span>
      </p>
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

    </div>
  );
}
