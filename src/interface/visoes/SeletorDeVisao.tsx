import { useMemo, useRef, useSyncExternalStore, type KeyboardEvent } from 'react';
import { ATALHO_ALTERNAR_EDITOR_E_TERMINAL, ATALHO_DIVIDIR, SELETOR_DE_VISAO, VISAO_DIVIDIR, VISAO_EDITOR, VISAO_TERMINAL } from '../../compartilhado/textos';
import { Tooltip } from '../comum/Tooltip';
import { estadoDoEditor } from '../editor/fonte-do-editor';
import type { Visao } from '../estado/contrato';
import { estadoDosTerminais } from '../terminal/fonte-dos-terminais';
import { marcasDoSeletor, type MarcaDoSeletor } from './marcas';
import './visoes.css';

/** `atalho` é o que a dica mostra (R-06.6); `teclas`, o mesmo atalho para `aria-keyshortcuts`. */
const OPCOES: ReadonlyArray<{ visao: Visao; rotulo: string; atalho: string; teclas: string }> = [
  { visao: 'editor', rotulo: VISAO_EDITOR, atalho: ATALHO_ALTERNAR_EDITOR_E_TERMINAL, teclas: "Control+'" },
  { visao: 'terminal', rotulo: VISAO_TERMINAL, atalho: ATALHO_ALTERNAR_EDITOR_E_TERMINAL, teclas: "Control+'" },
  { visao: 'dividir', rotulo: VISAO_DIVIDIR, atalho: ATALHO_DIVIDIR, teclas: 'Control+Shift+J' },
];

const SEM_MARCAS: readonly MarcaDoSeletor[] = [];

/** `levarFoco`: depois de trocar, o foco vai para a visão que apareceu (clique, Enter, Espaço); com as setas, fica no seletor. */
export type AoEscolherVisao = (visao: Visao, levarFoco: boolean) => void;

interface Propriedades {
  /** O projeto ativo: as marcas são das abas e dos terminais dele. */
  projetoId: string;
  visao: Visao;
  aoEscolher: AoEscolherVisao;
  /** Barra de título sem espaço (R-06.12): cada segmento vira um ícone, com o nome na dica e no nome falado. */
  compacto?: boolean;
  /** De que lado a dica abre: na barra de status, no pé da janela, ela abre para cima (D-291). */
  ladoDaDica?: 'abaixo' | 'acima-fim';
}

/**
 * Seletor de visão da barra de título (R-06.4, R-06.15): um grupo de três opções (`radiogroup`) com setas, Home e End e
 * foco móvel (só a escolhida entra na tabulação). A escolhida tem fundo `--pc`, texto `--sobre-cor` e peso 600 (o segundo
 * sinal, R-06.2). Fica fora da área de arrasto da barra (CA-D.4). Cada segmento mostra o que acontece no lado dele
 * (R-06.14): o ponto de não salvo e a exclamação no "Editor", o triângulo de em execução e a exclamação no "Terminal", com
 * forma própria, o texto alternativo no nome falado e na dica, e o atalho na dica (R-06.6).
 */
export function SeletorDeVisao({ projetoId, visao, aoEscolher, compacto = false, ladoDaDica = 'abaixo' }: Propriedades) {
  const grupo = useRef<HTMLDivElement>(null);
  const editor = estadoDoEditor();
  const terminais = estadoDosTerminais();
  const abasDoEditor = useSyncExternalStore(editor.assinar, editor.obter).porProjeto.get(projetoId)?.abas;
  const abasDeTerminal = useSyncExternalStore(terminais.assinar, terminais.obter).porProjeto.get(projetoId)?.abas;
  const marcas = useMemo(() => marcasDoSeletor(abasDoEditor ?? [], abasDeTerminal ?? []), [abasDoEditor, abasDeTerminal]);

  const escolherPorTecla = (destino: Visao) => {
    aoEscolher(destino, false);
    grupo.current?.querySelector<HTMLElement>(`[data-visao="${destino}"]`)?.focus();
  };

  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (evento.ctrlKey || evento.altKey || evento.metaKey) return;
    const indice = OPCOES.findIndex((o) => o.visao === visao);
    const ir = (i: number) => escolherPorTecla(OPCOES[(i + OPCOES.length) % OPCOES.length]!.visao);
    switch (evento.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        ir(indice + 1);
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        ir(indice - 1);
        break;
      case 'Home':
        ir(0);
        break;
      case 'End':
        ir(OPCOES.length - 1);
        break;
      default:
        return;
    }
    evento.preventDefault();
  };

  return (
    <div ref={grupo} className={compacto ? 'seletor-de-visao seletor-de-visao--compacto' : 'seletor-de-visao'} role="radiogroup" aria-label={SELETOR_DE_VISAO} onKeyDown={aoTeclar}>
      {OPCOES.map(({ visao: opcao, rotulo, atalho, teclas }) => {
        const escolhida = opcao === visao;
        const doLado = opcao === 'dividir' ? SEM_MARCAS : marcas[opcao];
        const textos = doLado.map((m) => m.texto);
        return (
          // A dica leva o nome (o único lugar em que ele aparece no modo compacto), as marcas por extenso e o atalho. O leitor
          // de tela já tem tudo isso no nome do segmento, então a dica não é a descrição dele.
          <Tooltip key={opcao} texto={rotulo} detalhes={textos} atalho={atalho} descricao="" lado={ladoDaDica}>
            <button
              type="button"
              role="radio"
              aria-checked={escolhida}
              aria-label={[rotulo, ...textos].join(', ')}
              aria-keyshortcuts={teclas}
              tabIndex={escolhida ? 0 : -1}
              className="seletor-de-visao__opcao"
              data-visao={opcao}
              // F6 entra na barra de título pela opção escolhida (não pela última focada, que pode já não ser a escolhida).
              data-foco-inicial={escolhida || undefined}
              // Enter, Espaço e clique chegam como clique no botão.
              onClick={() => aoEscolher(opcao, true)}
            >
              {compacto ? <IconeDaVisao visao={opcao} /> : rotulo}
              {doLado.map((marca) => (
                <span key={marca.forma} className={`seletor-de-visao__marca seletor-de-visao__marca--${marca.forma}`} data-marca={marca.forma} aria-hidden="true">
                  {marca.forma === 'exclamacao' ? '!' : null}
                </span>
              ))}
            </button>
          </Tooltip>
        );
      })}
    </div>
  );
}

/**
 * O ícone de cada visão no seletor compacto (R-06.12: "o seletor vira três ícones"), desenhado aqui, na cor do texto do
 * segmento: linhas de código (Editor), o sinal de comando (Terminal) e a área partida ao meio (Dividir).
 */
function IconeDaVisao({ visao }: { visao: Visao }) {
  return (
    <svg className="seletor-de-visao__icone" viewBox="0 0 14 14" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {visao === 'editor' && <path d="M2 3.5h7M2 7h10M2 10.5h5" />}
      {visao === 'terminal' && <path d="M2.5 4l3.5 3-3.5 3M7.5 10.5h4" />}
      {visao === 'dividir' && (
        <>
          <rect x={1.5} y={2.5} width={11} height={9} rx={1.5} />
          <path d="M7 2.5v9" />
        </>
      )}
    </svg>
  );
}
