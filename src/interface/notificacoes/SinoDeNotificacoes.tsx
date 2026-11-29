// O sino de notificações na barra de título (F-18, D-316; no lugar do protótipo da D-266). A lista é pronta no principal
// (`notificacoes.mudou`); daqui só vão ids. Teclado (R-06 e CA-18.19): a lista abre com o foco no primeiro não lido (sem não
// lido, no primeiro aviso; vazia, em "Marcar todos como lidos"); setas para cima e para baixo (e Home e End) andam entre os
// avisos, com tabindex móvel; Tab vai às ações; Esc e o clique fora fecham e devolvem o foco ao sino. A região `aria-live`
// anuncia "Nova notificação: <rótulo>" a cada aviso novo não lido (não na carga).
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from 'react';
import type { AvisoNaLista, GrupoDeAvisos } from '../../compartilhado/notificacoes';
import {
  BUSCANDO_AVISOS,
  ENTRAR,
  linhaDeBase,
  MARCAR_COMO_LIDO,
  MARCAR_TODOS_COMO_LIDOS,
  NENHUMA_NOTIFICACAO,
  NOTIFICACOES,
  novaNotificacao,
  prNumero,
  rotuloDoSino,
  seloDoSino,
  TERMINAL_FECHADO,
} from '../../compartilhado/textos';
import { useEstadoDaLoja, useLoja } from '../estado/usar-loja';
import { moduloAtivo } from '../modulos/modulos';
import { avisoInicial, contagemDoAviso, dataDaLinhaDeBase, rotuloDoAviso, tempoDoAviso, textoDoErro } from './formatar';
import { fonteDasNotificacoes, irAoDestino, VISAO_VAZIA } from './fonte-das-notificacoes';
import './sino.css';

type Grupo = Pick<GrupoDeAvisos, 'id' | 'tipo' | 'rotulo'>;

export function SinoDeNotificacoes() {
  const loja = useLoja();
  const { projetos } = useEstadoDaLoja();
  const fonte = fonteDasNotificacoes();
  const visao = useSyncExternalStore(fonte.assinar, fonte.obter);
  const [aberto, setAberto] = useState(false);
  const [atual, setAtual] = useState<string | null>(null);
  const [agora, setAgora] = useState(() => Date.now());
  // Os avisos cujo clique deu "terminal fechado": continuam na lista aberta, com "Terminal fechado" no lugar do tempo.
  const [fechados, setFechados] = useState<ReadonlyMap<string, { grupo: Grupo; aviso: AvisoNaLista }>>(new Map());
  // Um nó por anúncio (chave = id do aviso): dois avisos novos do mesmo tipo têm o mesmo texto, e só um nó novo faz o
  // leitor de tela anunciar de novo.
  const [anuncio, setAnuncio] = useState<{ id: string; texto: string } | null>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const marcarTodos = useRef<HTMLButtonElement>(null);
  const idDaLista = useId();

  const grupos = useMemo(() => {
    const lista = visao.grupos.map((g) => ({ ...g, avisos: [...g.avisos] }));
    for (const [id, { grupo, aviso }] of fechados) {
      if (lista.some((g) => g.avisos.some((a) => a.id === id))) continue;
      let destino = lista.find((g) => g.id === grupo.id);
      if (!destino) {
        destino = { ...grupo, avisos: [] };
        lista.push(destino);
      }
      destino.avisos.push(aviso);
      destino.avisos.sort((a, b) => b.quando - a.quando);
    }
    return lista;
  }, [visao, fechados]);
  const ordem = useMemo(() => grupos.flatMap((g) => g.avisos.map((a) => a.id)), [grupos]);

  // A região viva: só os avisos que chegam depois da primeira visão do principal.
  const vistos = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (visao === VISAO_VAZIA) return;
    const todos = visao.grupos.flatMap((g) => g.avisos);
    if (vistos.current === null) {
      vistos.current = new Set(todos.map((a) => a.id));
      return;
    }
    const novo = todos.find((a) => !a.lido && !vistos.current!.has(a.id));
    for (const a of todos) vistos.current.add(a.id);
    if (novo) setAnuncio({ id: novo.id, texto: novaNotificacao(rotuloDoAviso(novo)) });
  }, [visao]);

  const focarAviso = (id: string | null): void => {
    if (id === null) {
      marcarTodos.current?.focus();
      return;
    }
    caixa.current?.querySelector<HTMLElement>(`[data-aviso-id="${CSS.escape(id)}"]`)?.focus();
  };

  const fechar = (devolverFoco: boolean): void => {
    setAberto(false);
    setFechados(new Map());
    if (devolverFoco) botao.current?.focus();
  };

  const abrir = (): void => {
    const inicial = avisoInicial(visao);
    setAtual(inicial);
    setAgora(Date.now());
    setAberto(true);
  };

  // Ao abrir, o foco vai ao aviso inicial (ou a "Marcar todos como lidos").
  const recemAberto = useRef(false);
  useEffect(() => {
    if (!aberto) return;
    recemAberto.current = true;
  }, [aberto]);
  useEffect(() => {
    if (!aberto || !recemAberto.current) return;
    recemAberto.current = false;
    focarAviso(atual);
  });

  // O aviso com o foco móvel saiu da lista (lido em outro lugar, terminal fechado): o móvel passa ao primeiro.
  useEffect(() => {
    if (!aberto || atual === null || ordem.includes(atual)) return;
    const perdeuFoco = document.activeElement === document.body || document.activeElement === null;
    const proximo = ordem[0] ?? null;
    setAtual(proximo);
    if (perdeuFoco) requestAnimationFrame(() => focarAviso(proximo));
  }, [aberto, atual, ordem]);

  // Aberta, a hora relativa anda a cada minuto; o clique fora fecha.
  useEffect(() => {
    if (!aberto) return;
    const relogio = setInterval(() => setAgora(Date.now()), 60_000);
    const fora = (e: MouseEvent): void => {
      if (caixa.current && e.target instanceof Node && caixa.current.contains(e.target)) return;
      setAberto(false);
      setFechados(new Map());
      // O foco volta ao sino, a menos que o clique o tenha posto em outro controle.
      setTimeout(() => {
        if (document.activeElement === document.body || document.activeElement === null) botao.current?.focus();
      }, 0);
    };
    window.addEventListener('mousedown', fora);
    return () => {
      clearInterval(relogio);
      window.removeEventListener('mousedown', fora);
    };
  }, [aberto]);

  const aoTeclar = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      fechar(true);
    }
  };

  const aoTeclarNosAvisos = (e: KeyboardEvent): void => {
    if (ordem.length === 0) return;
    const i = atual === null ? -1 : ordem.indexOf(atual);
    let alvo: number | null = null;
    if (e.key === 'ArrowDown') alvo = Math.min(ordem.length - 1, i + 1);
    else if (e.key === 'ArrowUp') alvo = Math.max(0, i - 1);
    else if (e.key === 'Home') alvo = 0;
    else if (e.key === 'End') alvo = ordem.length - 1;
    if (alvo === null) return;
    e.preventDefault();
    e.stopPropagation();
    const id = ordem[alvo]!;
    setAtual(id);
    focarAviso(id);
  };

  const clicar = async (aviso: AvisoNaLista, grupo: Grupo): Promise<void> => {
    if (fechados.has(aviso.id)) return;
    setAtual(aviso.id);
    const destino = await fonte.abrir(aviso.id);
    if (destino?.tipo === 'terminal-fechado') {
      setFechados((m) => new Map(m).set(aviso.id, { grupo, aviso: { ...aviso, lido: true } }));
      return;
    }
    setAberto(false);
    setFechados(new Map());
    const foi = destino !== null && (await irAoDestino(loja, destino));
    if (!foi) botao.current?.focus();
  };

  const nomeDoProjeto = (id: string | null): string | null => (id === null ? null : (projetos.projetos.find((p) => p.id === id)?.nome ?? null));
  const vazia = grupos.length === 0;
  const buscando = vazia && visao.buscando && visao.erros.length === 0 && visao.linhasDeBase.length === 0;

  return (
    <div ref={caixa} className="sino sem-arrasto" onKeyDown={aberto ? aoTeclar : undefined}>
      <button
        ref={botao}
        type="button"
        className="sino__botao"
        aria-label={rotuloDoSino(visao.naoLidos)}
        aria-expanded={aberto}
        aria-haspopup="dialog"
        aria-controls={aberto ? idDaLista : undefined}
        data-acao="sino"
        onClick={() => (aberto ? fechar(false) : abrir())}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" />
        </svg>
        {visao.naoLidos > 0 && (
          <span className="sino__selo" aria-hidden="true" data-parte="selo-do-sino">
            {seloDoSino(visao.naoLidos)}
          </span>
        )}
      </button>
      <span className="sino__anuncio" aria-live="polite" data-parte="anuncio-do-sino">
        {anuncio && (
          <span key={anuncio.id} data-anuncio-de={anuncio.id}>
            {anuncio.texto}
          </span>
        )}
      </span>
      {aberto && (
        <div id={idDaLista} className="sino__lista" role="dialog" aria-label={NOTIFICACOES}>
          <header className="sino__topo">
            <span aria-hidden="true">{NOTIFICACOES}</span>
          </header>
          {visao.erros.map((erro) => (
            <p key={erro.chave} className="sino__erro" data-parte="erro-da-conta">
              <span>{textoDoErro(erro)}</span>
              {erro.codigo === 'sem-login' && (
                <button
                  type="button"
                  className="sino__acao"
                  onClick={() => {
                    fechar(false);
                    moduloAtivo.definir('consumo');
                  }}
                >
                  {ENTRAR}
                </button>
              )}
            </p>
          ))}
          {visao.linhasDeBase.map((l) => (
            <p key={`${l.login}-${l.data}`} className="sino__nota" data-parte="linha-de-base">
              {linhaDeBase(dataDaLinhaDeBase(l.data), l.login)}
            </p>
          ))}
          {vazia && (
            <p className="sino__nota" role="status">
              {buscando ? BUSCANDO_AVISOS : NENHUMA_NOTIFICACAO}
            </p>
          )}
          {!vazia && (
            <div className="sino__grupos" onKeyDown={aoTeclarNosAvisos}>
              {grupos.map((grupo) => (
                <GrupoDoSino key={grupo.id} grupo={grupo}>
                  {grupo.avisos.map((aviso) => {
                    const movel = aviso.id === atual ? 0 : -1;
                    const fechado = fechados.has(aviso.id);
                    const contagem = contagemDoAviso(aviso.contagens);
                    const onde = nomeDoProjeto(aviso.projeto) ?? aviso.repositorio;
                    return (
                      <div key={aviso.id} className="sino__aviso" data-lido={aviso.lido} data-fechado={fechado || undefined}>
                        <button
                          type="button"
                          className="sino__abrir"
                          data-aviso-id={aviso.id}
                          tabIndex={movel}
                          aria-disabled={fechado || undefined}
                          onFocus={() => setAtual(aviso.id)}
                          onClick={() => void clicar(aviso, grupo)}
                        >
                          <span className="sino__ponto" aria-hidden="true" />
                          <span className="sino__textos">
                            <span className="sino__titulo">{rotuloDoAviso(aviso)}</span>
                            <span className="sino__detalhe">{[onde, aviso.pr === null ? null : prNumero(aviso.pr), aviso.versao, contagem].filter((p) => p !== null).join(' · ')}</span>
                          </span>
                          <span className="sino__quando">{fechado ? TERMINAL_FECHADO : tempoDoAviso(aviso.quando, agora)}</span>
                        </button>
                        {!aviso.lido && (
                          <button type="button" className="sino__acao" tabIndex={movel} onClick={() => fonte.marcarLido(aviso.id)}>
                            {MARCAR_COMO_LIDO}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </GrupoDoSino>
              ))}
            </div>
          )}
          <footer className="sino__pe">
            <button ref={marcarTodos} type="button" className="sino__acao" data-acao="marcar-todos" onClick={() => fonte.marcarTodos()}>
              {MARCAR_TODOS_COMO_LIDOS}
            </button>
          </footer>
        </div>
      )}
    </div>
  );
}

function GrupoDoSino({ grupo, children }: { grupo: Grupo; children: ReactNode }) {
  const id = useId();
  return (
    <div className="sino__grupo" role="group" aria-labelledby={id} data-grupo={grupo.tipo}>
      <div id={id} className="sino__rotulo-do-grupo">
        {grupo.rotulo}
      </div>
      {children}
    </div>
  );
}
