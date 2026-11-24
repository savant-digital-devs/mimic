import { memo, useLayoutEffect, useRef } from 'react';
import { motivoDe } from '../../compartilhado/erros';
import {
  ACESSO_NEGADO_NA_ARVORE,
  FORA_DO_PROJETO_NA_ARVORE,
  MARCA_DE_LINK,
  maisItensNaArvore,
  PASTA_VAZIA,
  semLeitura,
} from '../../compartilhado/textos';
import { useDepoisDe } from '../comum/usar-depois-de';
import { IconeDoArquivo } from '../icones/IconeDoArquivo';
import { SUFIXO_DO_ESTADO, type Linha } from './linhas';
import { NomeDoItem } from './NomeDoItem';

/** R-06.10: o indicador no lugar do ícone da pasta só aparece depois de 200 ms de leitura. */
const ATRASO_DO_INDICADOR_MS = 200;
/** Recuo por classe até 24 níveis (`arvore.css`); acima disso, o de 24. */
const NIVEL_MAXIMO = 24;
export const PREFIXO_DO_ITEM = 'item:';

interface Propriedades {
  linha: Linha;
  /** Índice da linha na lista inteira (`data-linha`, para a árvore achar o elemento depois do desenho). */
  indice: number;
  /** A linha do foco móvel: a única na tabulação. */
  atual: boolean;
  selecionada: boolean;
  /**
   * Linha com foco fora da janela desenhada: posta na posição dela (px) por cima do espaço reservado, para o foco não sair
   * do DOM. `null` dentro da janela.
   */
  topo: number | null;
}

function textoDoEstado(linha: Linha): string {
  if (linha.papel === 'mais') return maisItensNaArvore(linha.resto ?? 0);
  switch (linha.estado) {
    case 'vazia':
      return PASTA_VAZIA;
    case 'negada':
      return ACESSO_NEGADO_NA_ARVORE;
    case 'fora':
      return FORA_DO_PROJETO_NA_ARVORE;
    default: {
      const codigo = linha.codigo ?? 'INESPERADO';
      // O caminho da pasta como a árvore o mostra (relativo ao projeto): a interface não monta caminho absoluto (D-050).
      return semLeitura(linha.chave.slice(0, -SUFIXO_DO_ESTADO.length), motivoDe(codigo === 'CONFLITO_DISCO' ? 'INESPERADO' : codigo));
    }
  }
}

/**
 * Uma linha da árvore (`treeitem`): ícone (ou o indicador de leitura no lugar do ícone da pasta), o nome como texto e a marca
 * de link. As linhas de estado e de "e mais <n> itens" são `treeitem` desabilitados (texto `--fraco` em itálico).
 */
export const LinhaDaArvore = memo(function LinhaDaArvore({ linha, indice, atual, selecionada, topo }: Propriedades) {
  const elemento = useRef<HTMLLIElement>(null);
  const mostrarIndicador = useDepoisDe(linha.lendo, ATRASO_DO_INDICADOR_MS);

  // Posição pelo CSSOM (a política de conteúdo não aceita estilo em linha, D-123).
  useLayoutEffect(() => {
    const li = elemento.current;
    if (!li) return;
    if (topo === null) li.style.removeProperty('--arvore-y');
    else li.style.setProperty('--arvore-y', `${topo}px`);
  }, [topo]);

  const comuns = {
    ref: elemento,
    role: 'treeitem',
    'aria-level': linha.nivel + 1,
    'aria-setsize': linha.irmaos,
    'aria-posinset': linha.posicao,
    tabIndex: atual ? 0 : -1,
    'data-linha': indice,
    'data-nivel': Math.min(linha.nivel, NIVEL_MAXIMO),
    'data-foco-inicial': atual || undefined,
  } as const;
  const classe = topo === null ? 'nd' : 'nd nd--fora';

  if (linha.papel !== 'item') {
    return (
      <li {...comuns} className={`${classe} nd--estado`} aria-disabled="true">
        <span className="nd__texto">{textoDoEstado(linha)}</span>
      </li>
    );
  }

  const ehPasta = linha.tipo === 'pasta';
  return (
    <li
      {...comuns}
      className={classe}
      aria-selected={selecionada}
      aria-expanded={linha.expansivel ? linha.aberta : undefined}
      aria-busy={mostrarIndicador || undefined}
      data-tipo={linha.tipo}
      data-foco={`${PREFIXO_DO_ITEM}${linha.chave}`}
    >
      {/* Seta da pasta (como no VS Code); no arquivo, o mesmo espaço vazio para os nomes alinharem. */}
      <span className={ehPasta ? `nd__seta${linha.aberta ? ' nd__seta--aberta' : ''}` : 'nd__seta nd__seta--vazia'} aria-hidden="true">
        {ehPasta && (
          <svg width="16" height="16" viewBox="0 0 16 16" focusable="false">
            <path d="M6 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
      {ehPasta && mostrarIndicador ? (
        <span className="indicador nd__indicador" aria-hidden="true" />
      ) : (
        <IconeDoArquivo nome={linha.nome} tipo={ehPasta ? 'pasta' : 'arquivo'} aberta={ehPasta && linha.aberta} />
      )}
      <NomeDoItem nome={linha.nome} />
      {linha.link !== 'nao' && (
        <>
          <span className="nd__link" aria-hidden="true">
            ↗
          </span>
          <span className="arvore__leitor">{MARCA_DE_LINK}</span>
        </>
      )}
    </li>
  );
});
