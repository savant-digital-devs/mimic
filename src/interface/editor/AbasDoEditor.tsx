import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode, type WheelEvent } from 'react';
import { ABA_APAGADA, ABA_COM_FALHA, ABA_EM_CONFLITO, abaNaoSalva, ABAS_DO_EDITOR, ATALHO_FECHAR_ABA } from '../../compartilhado/textos';
import { NomeDoItem } from '../arvore/NomeDoItem';
import { useDepoisDe } from '../comum/usar-depois-de';
import { IconeDoArquivo } from '../icones/IconeDoArquivo';
import type { AbaDoEditor } from './estado-do-editor';
import { sufixosDasAbas } from './nomes-das-abas';
import '../comum/tooltip.css';

interface Propriedades {
  abas: readonly AbaDoEditor[];
  ativaId: string | null;
  /** `levarFoco`: clique, Enter e Espaço levam o foco ao editor; as setas escolhem a aba e ficam na barra. */
  aoAtivar(abaId: string, levarFoco: boolean): void;
  /** Botão de fechar, clique do meio e Delete (R-03.11): quem recebe pergunta antes, se a aba está suja. */
  aoFechar(aba: AbaDoEditor): void;
  /** Botão direito, tecla de menu e Shift+F10: o menu da aba; sem `ponto`, abre ao lado da âncora. */
  aoPedirMenu(aba: AbaDoEditor, ancora: HTMLElement, ponto?: { x: number; y: number }): void;
  /** O que fica à direita da barra, fora da lista de abas (o `.sp` do mockup): o botão do preview de Markdown (R-11.1). */
  acoes?: ReactNode;
}

/** O id do botão da aba, que o painel do editor cita em `aria-labelledby`. */
export const idDaAbaDoEditor = (abaId: string): string => `aba-do-editor-${abaId}`;
/** O `data-foco` da aba, para o foco voltar a ela (R-06.9). */
export const focoDaAba = (abaId: string): string => `aba-do-editor:${abaId}`;

/** Folga entre a dica do caminho e a aba, e entre ela e as bordas da janela (px). */
const MARGEM_DA_DICA = 8;

/**
 * A barra de abas do editor do projeto (R-03.11; `.tabs` e `.tab` do mockup; estados de tokens.md, "aba"), no mesmo desenho
 * da barra de abas de terminal: uma aba por arquivo, com o ícone do tipo, o nome (texto puro, cortado), a pasta como sufixo
 * nos nomes repetidos, o ponto de não salvo (que dá lugar ao botão de fechar com o mouse na aba) e a exclamação da aba com
 * falha ou em conflito. É uma região própria (F6), antes do editor. Lista com foco móvel: só a ativa entra na tabulação;
 * setas, Home e End escolhem; Delete fecha. Muitas abas rolam na horizontal, com a ativa sempre à vista.
 */
export function AbasDoEditor({ abas, ativaId, aoAtivar, aoFechar, aoPedirMenu, acoes }: Propriedades) {
  const lista = useRef<HTMLDivElement>(null);
  const sufixos = useMemo(() => sufixosDasAbas(abas), [abas]);
  const [dica, setDica] = useState<{ aba: AbaDoEditor; alvo: HTMLElement } | null>(null);

  // CA-03.19: a aba ativa fica visível (ao ativar e quando a barra muda de largura).
  useLayoutEffect(() => {
    const elemento = lista.current;
    if (!elemento || ativaId === null) return;
    const mostrar = () => elemento.querySelector(`[data-aba-id="${CSS.escape(ativaId)}"]`)?.closest('.aba-do-editor')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    mostrar();
    const observador = new ResizeObserver(mostrar);
    observador.observe(elemento);
    return () => observador.disconnect();
  }, [ativaId, abas.length]);

  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (evento.ctrlKey || evento.altKey || evento.metaKey) return;
    const alvo = evento.target instanceof HTMLElement ? evento.target : null;
    const atual = abas.findIndex((a) => a.id === alvo?.dataset['abaId']);
    if (atual < 0 || !alvo) return;
    const ir = (indice: number) => {
      const destino = abas[(indice + abas.length) % abas.length];
      if (!destino) return;
      aoAtivar(destino.id, false);
      evento.currentTarget.querySelector<HTMLElement>(`[data-aba-id="${CSS.escape(destino.id)}"]`)?.focus();
    };
    if (evento.shiftKey) {
      if (evento.key !== 'F10') return;
      aoPedirMenu(abas[atual]!, alvo);
    } else if (evento.key === 'ArrowRight') ir(atual + 1);
    else if (evento.key === 'ArrowLeft') ir(atual - 1);
    else if (evento.key === 'Home') ir(0);
    else if (evento.key === 'End') ir(abas.length - 1);
    else if (evento.key === 'Delete') aoFechar(abas[atual]!);
    else if (evento.key === 'ContextMenu') aoPedirMenu(abas[atual]!, alvo);
    else return;
    evento.preventDefault();
  };

  // A roda do mouse rola a barra na horizontal (não há barra de rolagem visível).
  const aoRodar = (evento: WheelEvent<HTMLDivElement>) => {
    if (evento.deltaY !== 0 && evento.deltaX === 0) evento.currentTarget.scrollLeft += evento.deltaY;
  };

  return (
    <div className="abas-do-editor" data-regiao="abas-do-editor">
      <div ref={lista} className="abas-do-editor__lista" role="tablist" aria-label={ABAS_DO_EDITOR} onKeyDown={aoTeclar} onWheel={aoRodar} onScroll={() => setDica(null)}>
        {abas.map((aba) => (
          <Aba
            key={aba.id}
            aba={aba}
            sufixo={sufixos.get(aba.id) ?? null}
            ativa={aba.id === ativaId}
            aoAtivar={() => aoAtivar(aba.id, true)}
            aoFechar={() => aoFechar(aba)}
            aoPedirMenu={(ancora, ponto) => aoPedirMenu(aba, ancora, ponto)}
            aoApontar={(alvo) => setDica(alvo ? { aba, alvo } : null)}
          />
        ))}
      </div>
      {/* Fora da lista de abas (que só tem abas) e dentro da região: alcançado por Tab a partir da aba ativa. */}
      {acoes ? <div className="abas-do-editor__acoes">{acoes}</div> : null}
      {dica && dica.aba.tipo !== 'configuracoes' && <DicaDaAba key={dica.aba.id} relativo={dica.aba.relativo} alvo={dica.alvo} aoFechar={() => setDica(null)} />}
    </div>
  );
}

interface PropriedadesDaAba {
  aba: AbaDoEditor;
  sufixo: string | null;
  ativa: boolean;
  aoAtivar(): void;
  aoFechar(): void;
  aoPedirMenu(ancora: HTMLElement, ponto?: { x: number; y: number }): void;
  /** O mouse ou o foco entrou (o elemento) ou saiu (`null`) da aba: a dica com o caminho. */
  aoApontar(alvo: HTMLElement | null): void;
}

function Aba({ aba, sufixo, ativa, aoAtivar, aoFechar, aoPedirMenu, aoApontar }: PropriedadesDaAba) {
  const botao = useRef<HTMLButtonElement>(null);
  // R-06.10: o indicador de gravação só aparece depois de 200 ms.
  const salvando = useDepoisDe(aba.salvando, 200);
  // R-03.7 e R-03.9: apagada no disco, em conflito ou com falha mostra a exclamação mesmo inativa; a apagada também risca o nome.
  const alerta = aba.apagada ? ABA_APAGADA : aba.conflito ? ABA_EM_CONFLITO : aba.falha !== null ? ABA_COM_FALHA : null;
  // O que está dentro de uma aba é apresentação para o leitor de tela: marcas e sufixo entram no nome falado (R-03.7, R-06.2).
  const nomeFalado = sufixo === null ? aba.nome : `${aba.nome} (${sufixo})`;
  const falado = [aba.suja ? abaNaoSalva(nomeFalado) : nomeFalado, alerta].filter(Boolean).join(', ');

  // Clique do meio fecha (R-03.11); o `mousedown` do meio é impedido para a rolagem automática do navegador não abrir.
  const aoBotaoDoMeio = (evento: MouseEvent) => {
    if (evento.button !== 1) return;
    evento.preventDefault();
    if (evento.type === 'auxclick') aoFechar();
  };

  return (
    <div
      className={ativa ? 'aba-do-editor aba-do-editor--ativa' : 'aba-do-editor'}
      role="presentation"
      data-suja={aba.suja || undefined}
      data-alerta={alerta !== null || undefined}
      data-apagada={aba.apagada || undefined}
      onMouseDown={aoBotaoDoMeio}
      onAuxClick={aoBotaoDoMeio}
      onMouseEnter={(evento) => aoApontar(evento.currentTarget)}
      onMouseLeave={() => aoApontar(null)}
      onContextMenu={(evento) => {
        evento.preventDefault();
        // A tecla de menu e Shift+F10 já pediram o menu pelo `keydown`; aqui só o botão direito.
        if (evento.button === 2 && botao.current) aoPedirMenu(botao.current, { x: evento.clientX, y: evento.clientY });
      }}
    >
      <button
        ref={botao}
        type="button"
        role="tab"
        id={idDaAbaDoEditor(aba.id)}
        className="aba-do-editor__nome"
        aria-selected={ativa}
        aria-label={falado}
        aria-keyshortcuts={ativa ? 'Control+W' : undefined}
        aria-busy={salvando || undefined}
        tabIndex={ativa ? 0 : -1}
        data-aba-id={aba.id}
        data-foco={focoDaAba(aba.id)}
        onClick={aoAtivar}
        onFocus={(evento) => aoApontar(evento.currentTarget.parentElement)}
        onBlur={() => aoApontar(null)}
      >
        {salvando ? (
          <span className="indicador" aria-hidden="true" />
        ) : aba.tipo === 'configuracoes' ? (
          // A aba das configurações do Mimic não é um arquivo: leva a engrenagem do botão do pé da barra (mockup).
          <span className="aba-do-editor__engrenagem" aria-hidden="true">
            ⚙
          </span>
        ) : (
          <IconeDoArquivo nome={aba.nome} tipo="arquivo" />
        )}
        <NomeDoItem nome={aba.nome} />
        {sufixo !== null && (
          <span className="aba-do-editor__sufixo">
            <NomeDoItem nome={sufixo} />
          </span>
        )}
        {alerta !== null && (
          <span className="aba-do-editor__alerta" aria-hidden="true">
            !
          </span>
        )}
      </button>
      {/* R-03.7: o ponto de não salvo; com o mouse na aba, o botão de fechar toma o lugar dele (R-03.11). */}
      <span className="aba-do-editor__ponto" aria-hidden="true" />
      {/*
        Fora da árvore de acessibilidade e da tabulação: uma lista de abas só tem abas. Pelo teclado, fechar é Delete na aba ou
        Ctrl+W (R-06.7); o atalho vai na dica da aba.
      */}
      <button type="button" className="aba-do-editor__fechar" aria-hidden="true" tabIndex={-1} data-fechar={aba.id} onClick={aoFechar}>
        ×
      </button>
    </div>
  );
}

/**
 * A dica da aba (R-03.11: o caminho ao passar o mouse; aqui também com o foco, R-06.12), com o atalho de fechar (R-06.6). Uma
 * só para a barra inteira e de posição fixa na janela, porque a lista rola na horizontal e cortaria uma dica presa à aba; a
 * posição vai pelo CSSOM (a política de conteúdo não aceita estilo em linha). O caminho é o relativo ao projeto (a interface
 * não tem o absoluto, D-050), sempre como texto. Só visual: o leitor de tela já tem o nome da aba.
 */
function DicaDaAba({ relativo, alvo, aoFechar }: { relativo: string; alvo: HTMLElement; aoFechar(): void }) {
  const elemento = useRef<HTMLSpanElement>(null);
  const fechar = useRef(aoFechar);
  fechar.current = aoFechar;

  useEffect(() => {
    const aoTeclar = (evento: globalThis.KeyboardEvent) => {
      if (evento.key === 'Escape') fechar.current();
    };
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, []);

  useLayoutEffect(() => {
    const caixa = elemento.current;
    if (!caixa) return;
    const ret = alvo.getBoundingClientRect();
    const x = Math.max(MARGEM_DA_DICA, Math.min(ret.left, window.innerWidth - caixa.offsetWidth - MARGEM_DA_DICA));
    caixa.style.setProperty('--dica-x', `${x}px`);
    caixa.style.setProperty('--dica-y', `${ret.bottom + MARGEM_DA_DICA / 2}px`);
  }, [alvo]);

  return (
    <span ref={elemento} className="tooltip dica-da-aba" aria-hidden="true">
      <NomeDoItem nome={relativo} />
      <kbd className="atalho">{ATALHO_FECHAR_ABA}</kbd>
    </span>
  );
}
