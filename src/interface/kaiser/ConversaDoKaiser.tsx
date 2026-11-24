import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { registrarAtalho } from '../atalhos/atalhos';
import { estadoDoEditor } from '../editor/fonte-do-editor';
import { analisarArquivo, EVENTO_DE_ANALISE, mudarAnalise } from './analise-do-arquivo';
import { useLoja } from '../estado/usar-loja';
import { conversasDoKaiser, LARGURA_MAXIMA_DO_KAISER, LARGURA_MINIMA_DO_KAISER, larguraNaFaixa, painelDoKaiser, type Bloco, type Mensagem } from './conversas';
import { CoroaDoKaiser } from './CoroaDoKaiser';
import { ehPasta, perguntaAoKaiser, sugestoesDoKaiser, type PedidoAoKaiser } from './kaiser';
import { lerMarkdown, type BlocoDeMarkdown, type Trecho } from './markdown';
import './conversa.css';

// D-264: a conversa com o Kaiser à direita da tela, como o chat do VS Code: balões, a resposta aparecendo enquanto é
// escrita, as ferramentas que ele usou e a largura ajustável pela divisória.

/** "Perguntar ao Kaiser" sobre o arquivo ativo do editor (e a seleção, se houver): Ctrl+I. */
function pedidoDoEditor(projetoId: string): PedidoAoKaiser {
  const armazem = estadoDoEditor();
  const { abas, ativaId } = armazem.obter().porProjeto.get(projetoId) ?? { abas: [], ativaId: null };
  const aba = abas.find((a) => a.id === ativaId);
  if (!aba || aba.tipo !== 'texto') return { projetoId };
  const estado = armazem.estadoDe(aba.id);
  const selecao = estado?.selection.main;
  if (!estado || !selecao || selecao.empty) return { projetoId, relativo: aba.relativo };
  return { projetoId, relativo: aba.relativo, selecao: { inicio: estado.doc.lineAt(selecao.from).number, fim: estado.doc.lineAt(selecao.to).number } };
}

/** D-270: pede ao Kaiser a análise da aba de texto ativa do projeto. */
export function analisarAbaAtiva(projetoId: string, avisar: (texto: string) => void): void {
  const armazem = estadoDoEditor();
  const { abas, ativaId } = armazem.obter().porProjeto.get(projetoId) ?? { abas: [], ativaId: null };
  const aba = abas.find((a) => a.id === ativaId);
  if (!aba || aba.tipo !== 'texto') {
    avisar('Abra um arquivo para o Kaiser analisar.');
    return;
  }
  void analisarArquivo(
    {
      enviar: (e) => window.mimic.kaiser.enviar(e),
      aoEvento: (ouvinte) => window.mimic.aoEvento.kaiser.evento(ouvinte),
      mudar: (abaId, analise) => armazem.transacionar(abaId, () => ({ effects: mudarAnalise.of(analise) })),
      totalDeLinhas: (abaId) => armazem.estadoDe(abaId)?.doc.lines ?? 0,
      avisar,
    },
    { projetoId, abaId: aba.id, relativo: aba.relativo },
  );
}

const VERBOS: Record<string, string> = {
  Read: 'Leu',
  Edit: 'Editou',
  MultiEdit: 'Editou',
  Write: 'Escreveu',
  NotebookEdit: 'Editou',
  Bash: 'Rodou',
  Grep: 'Buscou',
  Glob: 'Listou',
  WebFetch: 'Abriu',
  WebSearch: 'Pesquisou',
  TodoWrite: 'Planejou',
  Task: 'Delegou',
  Agent: 'Delegou',
  Skill: 'Usou a skill',
};

function Trechos({ trechos }: { trechos: Trecho[] }) {
  return (
    <>
      {trechos.map((t, i) => {
        if (t.tipo === 'codigo') return <code key={i}>{t.texto}</code>;
        if (t.tipo === 'forte') return <strong key={i}>{t.texto}</strong>;
        if (t.tipo === 'enfase') return <em key={i}>{t.texto}</em>;
        return <span key={i}>{t.texto}</span>;
      })}
    </>
  );
}

function BlocoMd({ bloco }: { bloco: BlocoDeMarkdown }): ReactNode {
  switch (bloco.tipo) {
    case 'paragrafo':
      return (
        <p>
          {bloco.linhas.map((linha, i) => (
            <span key={i}>
              {i > 0 && <br />}
              <Trechos trechos={linha} />
            </span>
          ))}
        </p>
      );
    case 'titulo':
      return (
        <p className="md__titulo" data-nivel={bloco.nivel}>
          <Trechos trechos={bloco.trechos} />
        </p>
      );
    case 'lista': {
      const itens = bloco.itens.map((item, i) => (
        <li key={i}>
          <Trechos trechos={item} />
        </li>
      ));
      return bloco.ordenada ? <ol>{itens}</ol> : <ul>{itens}</ul>;
    }
    case 'codigo':
      return (
        <div className="md__codigo">
          <div className="md__codigo-topo">
            <span>{bloco.linguagem || 'código'}</span>
            <button type="button" className="md__copiar" onClick={() => void navigator.clipboard?.writeText(bloco.texto)}>
              Copiar
            </button>
          </div>
          <pre>
            <code>{bloco.texto}</code>
          </pre>
        </div>
      );
  }
}

function Passo({ bloco }: { bloco: Extract<Bloco, { tipo: 'ferramenta' }> }) {
  return (
    <div className="kaiser-passo" data-ferramenta={bloco.nome}>
      <span className="kaiser-passo__ponto" aria-hidden="true" />
      <span className="kaiser-passo__verbo">{VERBOS[bloco.nome] ?? bloco.nome}</span>
      {bloco.resumo && <code className="kaiser-passo__alvo">{bloco.resumo}</code>}
    </div>
  );
}

function Balao({ mensagem }: { mensagem: Mensagem }) {
  if (mensagem.autor === 'voce') {
    const texto = mensagem.blocos.map((b) => (b.tipo === 'texto' ? b.texto : '')).join('');
    return (
      <div className="kaiser-msg kaiser-msg--voce">
        <div className="balao balao--voce">
          {mensagem.anexo && <span className="balao__anexo">@{mensagem.anexo}</span>}
          <span className="balao__texto">{texto}</span>
        </div>
      </div>
    );
  }
  const vazia = mensagem.blocos.length === 0;
  return (
    <div className="kaiser-msg kaiser-msg--kaiser" data-estado={mensagem.estado}>
      <span className="kaiser-msg__avatar" aria-hidden="true">
        <CoroaDoKaiser tamanho={16} />
      </span>
      <div className="balao balao--kaiser">
        {vazia && mensagem.estado === 'escrevendo' && (
          <span className="kaiser-pensando" aria-label="O Kaiser está pensando">
            <span />
            <span />
            <span />
          </span>
        )}
        {mensagem.blocos.map((bloco, i) =>
          bloco.tipo === 'ferramenta' ? (
            <Passo key={i} bloco={bloco} />
          ) : (
            <div key={i} className="md">
              {lerMarkdown(bloco.texto).map((b, j) => (
                <BlocoMd key={j} bloco={b} />
              ))}
            </div>
          ),
        )}
        {mensagem.estado === 'escrevendo' && !vazia && <span className="kaiser-cursor" aria-hidden="true" />}
        {mensagem.estado === 'erro' && (
          <p className="balao__erro" role="alert">
            {mensagem.erro}
          </p>
        )}
        {mensagem.estado === 'interrompida' && <p className="balao__nota">Interrompido.</p>}
        {mensagem.estado === 'pronta' && mensagem.duracaoMs !== undefined && <p className="balao__nota">{(mensagem.duracaoMs / 1000).toFixed(1)} s</p>}
      </div>
    </div>
  );
}

/** A divisória à esquerda do painel: arrastar para a esquerda o alarga; setas, Home e End pelo teclado. */
function DivisoriaDoKaiser({ largura }: { largura: number }) {
  const [arrastando, setArrastando] = useState(false);
  const inicio = useRef<{ x: number; px: number } | null>(null);
  const maximo = () => Math.min(LARGURA_MAXIMA_DO_KAISER, window.innerWidth - 480);
  const aoApertar = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    inicio.current = { x: e.clientX, px: largura };
    setArrastando(true);
  };
  const aoMover = (e: PointerEvent<HTMLDivElement>) => {
    if (!inicio.current) return;
    painelDoKaiser.definirLargura(larguraNaFaixa(inicio.current.px - (e.clientX - inicio.current.x), maximo()), false);
  };
  const aoSoltar = (e: PointerEvent<HTMLDivElement>) => {
    if (!inicio.current) return;
    inicio.current = null;
    setArrastando(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    painelDoKaiser.definirLargura(painelDoKaiser.obter().largura, true);
  };
  const aoTeclar = (e: KeyboardEvent<HTMLDivElement>) => {
    const passos: Record<string, number> = { ArrowLeft: 24, ArrowRight: -24 };
    let nova: number | null = null;
    if (e.key in passos) nova = largura + passos[e.key]!;
    else if (e.key === 'Home') nova = maximo();
    else if (e.key === 'End') nova = LARGURA_MINIMA_DO_KAISER;
    if (nova === null) return;
    e.preventDefault();
    painelDoKaiser.definirLargura(larguraNaFaixa(nova, maximo()), true);
  };
  return (
    <div
      className={`divisoria divisoria--do-kaiser${arrastando ? ' divisoria--arrastando' : ''}`}
      role="separator"
      aria-orientation="vertical"
      aria-label="Largura da conversa com o Kaiser"
      aria-valuenow={largura}
      aria-valuemin={LARGURA_MINIMA_DO_KAISER}
      aria-valuemax={LARGURA_MAXIMA_DO_KAISER}
      tabIndex={0}
      onPointerDown={aoApertar}
      onPointerMove={aoMover}
      onPointerUp={aoSoltar}
      onPointerCancel={aoSoltar}
      onKeyDown={aoTeclar}
      onDoubleClick={() => painelDoKaiser.definirLargura(420, true)}
    >
      <span className="divisoria__alca" aria-hidden="true" />
    </div>
  );
}

/** O atalho Ctrl+I: abre o painel com o arquivo ativo (e a seleção) como alvo. Fica montado com o projeto ativo. */
export function AtalhoDoKaiser({ projetoId }: { projetoId: string | null }) {
  const loja = useLoja();
  useEffect(() => {
    if (projetoId === null) return;
    const desfazer = [
      registrarAtalho({ codigo: 'KeyI', ctrl: true, contexto: 'global', acao: () => perguntaAoKaiser.abrir(pedidoDoEditor(projetoId)) }),
      // D-270: Ctrl+Shift+A, o Kaiser analisa o arquivo aberto e deixa as sugestões nas linhas.
      registrarAtalho({ codigo: 'KeyA', ctrl: true, shift: true, contexto: 'global', acao: () => analisarAbaAtiva(projetoId, (t) => loja.avisar(t)) }),
    ];
    const doEditor = () => analisarAbaAtiva(projetoId, (t) => loja.avisar(t));
    window.addEventListener(EVENTO_DE_ANALISE, doEditor);
    return () => {
      desfazer.forEach((d) => d());
      window.removeEventListener(EVENTO_DE_ANALISE, doEditor);
    };
  }, [projetoId, loja]);
  useEffect(() => {
    const parar = perguntaAoKaiser.assinar(() => {
      if (perguntaAoKaiser.obter()) painelDoKaiser.abrir();
    });
    return () => {
      parar();
    };
  }, []);
  return null;
}

export function ConversaDoKaiser({ projetoId }: { projetoId: string }) {
  const conversas = conversasDoKaiser();
  const conversa = useSyncExternalStore(conversas.assinar, () => conversas.de(projetoId));
  const { largura } = useSyncExternalStore(painelDoKaiser.assinar, painelDoKaiser.obter);
  const pedidoNovo = useSyncExternalStore(perguntaAoKaiser.assinar, perguntaAoKaiser.obter);
  const [texto, setTexto] = useState('');
  const [alvo, setAlvo] = useState<PedidoAoKaiser | null>(null);
  const painel = useRef<HTMLElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const colado = useRef(true);

  // A largura entra por CSSOM (sem estilo inline, D-123).
  useLayoutEffect(() => {
    painel.current?.style.setProperty('--largura-kaiser', `${largura}px`);
  }, [largura]);

  // Um pedido novo (botão direito, Ctrl+I, sugestão) vira o alvo e o rascunho do campo.
  useEffect(() => {
    if (!pedidoNovo || pedidoNovo.projetoId !== projetoId) return;
    setAlvo(pedidoNovo.relativo ? pedidoNovo : null);
    if (pedidoNovo.pergunta) setTexto(pedidoNovo.pergunta);
    perguntaAoKaiser.fechar();
    requestAnimationFrame(() => campo.current?.focus());
  }, [pedidoNovo, projetoId]);

  // Acompanha o fim da conversa enquanto a pessoa não rolou para cima.
  useLayoutEffect(() => {
    const el = lista.current;
    if (el && colado.current) el.scrollTop = el.scrollHeight;
  }, [conversa]);

  // O campo cresce com o texto até 8 linhas.
  useLayoutEffect(() => {
    const el = campo.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [texto]);

  const enviar = (pergunta: string) => {
    if (pergunta.trim() === '' || conversa.rodando) return;
    colado.current = true;
    void conversas.enviar(projetoId, pergunta, alvo ?? undefined);
    setTexto('');
    setAlvo(null);
  };

  const sugestoes = sugestoesDoKaiser(alvo ?? {}, ehPasta(alvo?.relativo));
  const nomeDoAlvo = alvo?.relativo?.replace(/\\/g, '/');

  return (
    <>
      <DivisoriaDoKaiser largura={largura} />
      <aside ref={painel} className="kaiser-lado" aria-label="Conversa com o Kaiser">
        <header className="kaiser-lado__topo">
          <span className="kaiser-lado__marca" aria-hidden="true">
            <CoroaDoKaiser tamanho={18} />
          </span>
          <div className="kaiser-lado__titulos">
            <strong className="kaiser-lado__nome">Kaiser</strong>
            <span className="kaiser-lado__estado" data-rodando={conversa.rodando}>
              {conversa.rodando ? 'trabalhando…' : 'pronto'}
            </span>
          </div>
          <button type="button" className="kaiser-lado__acao" title="Nova conversa" aria-label="Nova conversa" onClick={() => conversas.nova(projetoId)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
          <button type="button" className="kaiser-lado__acao" title="Fechar (a conversa continua)" aria-label="Fechar o painel do Kaiser" onClick={() => painelDoKaiser.fechar()}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </header>

        <div
          ref={lista}
          className="kaiser-lado__mensagens"
          role="log"
          aria-live="polite"
          onScroll={(e) => {
            const el = e.currentTarget;
            colado.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
          }}
        >
          {conversa.mensagens.length === 0 ? (
            <div className="kaiser-vazio">
              <span className="kaiser-vazio__marca" aria-hidden="true">
                <CoroaDoKaiser tamanho={34} />
              </span>
              <p className="kaiser-vazio__titulo">O que eu faço?</p>
              <p className="kaiser-vazio__texto">Peço só o que for preciso e mostro o que vou mudar antes de editar.</p>
              <div className="kaiser-vazio__sugestoes">
                {sugestoes.map((s) => (
                  <button key={s} type="button" className="sugestao-kaiser" onClick={() => enviar(s)}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            conversa.mensagens.map((m) => <Balao key={m.id} mensagem={m} />)
          )}
        </div>

        <form
          className="kaiser-compositor"
          onSubmit={(e) => {
            e.preventDefault();
            enviar(texto);
          }}
        >
          {nomeDoAlvo && (
            <div className="kaiser-compositor__alvos">
              <span className="kaiser-alvo">
                <span className="kaiser-alvo__nome">
                  @{nomeDoAlvo}
                  {alvo?.selecao && ` · linhas ${alvo.selecao.inicio}–${alvo.selecao.fim}`}
                </span>
                <button type="button" className="kaiser-alvo__tirar" aria-label="Tirar o alvo" onClick={() => setAlvo(null)}>
                  ×
                </button>
              </span>
            </div>
          )}
          {nomeDoAlvo && conversa.mensagens.length > 0 && (
            <div className="kaiser-compositor__sugestoes">
              {sugestoes.slice(0, 3).map((s) => (
                <button key={s} type="button" className="sugestao-kaiser sugestao-kaiser--pequena" onClick={() => enviar(s)}>
                  {s}
                </button>
              ))}
            </div>
          )}
          <textarea
            ref={campo}
            className="kaiser-compositor__campo"
            rows={1}
            placeholder={conversa.rodando ? 'O Kaiser está trabalhando…' : 'Peça ao Kaiser (Enter envia, Shift+Enter quebra a linha)'}
            aria-label="Mensagem ao Kaiser"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                enviar(texto);
              }
            }}
          />
          <div className="kaiser-compositor__pe">
            <span className="kaiser-compositor__nota">Claude Code · sua conta</span>
            {conversa.rodando ? (
              <button type="button" className="kaiser-compositor__parar" onClick={() => conversas.parar(projetoId)}>
                <span className="kaiser-compositor__quadrado" aria-hidden="true" />
                Parar
              </button>
            ) : (
              <button type="submit" className="kaiser-compositor__enviar" disabled={texto.trim() === ''} aria-label="Enviar">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 19V5M5 12l7-7 7 7" />
                </svg>
              </button>
            )}
          </div>
        </form>
      </aside>
    </>
  );
}
