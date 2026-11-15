// O arquivo ou o terminal ativo do projeto ativo, como a barra de título, o título da janela e a barra de status o mostram
// (R-06.4, R-06.12, R-03.13, CA-06.10): o arquivo ativo na visão Editor, o terminal ativo na visão Terminal e, em Dividir,
// o do lado com foco. Lê os dois armazéns da página; quem usa redesenha só quando uma aba muda, não a cada tecla.
import { useSyncExternalStore } from 'react';
import { nomeCompletoDaAba } from '../../compartilhado/terminais/aba';
import { nomeEmTexto } from '../arvore/nome-visivel';
import type { AbaDoEditor } from '../editor/estado-do-editor';
import { estadoDoEditor } from '../editor/fonte-do-editor';
import type { ProjetoNaBarra } from '../estado/contrato';
import { useEstadoDaLoja } from '../estado/usar-loja';
import type { AbaNaTela } from '../terminal/estado-dos-terminais';
import { estadoDosTerminais } from '../terminal/fonte-dos-terminais';
import { ladoEmDestaque, type Lado } from '../visoes/layout';

export interface ItemAtivo {
  /** O lado da área principal a que as barras se referem agora. */
  lado: Lado;
  /** A aba ativa do editor, quando o lado é o do editor. */
  aba: AbaDoEditor | null;
  /** O terminal ativo, quando o lado é o do terminal. */
  terminal: AbaNaTela | null;
  /** O nome que vai ao lado do projeto e no título da janela, como texto puro; `null` sem arquivo nem terminal ativo. */
  nome: string | null;
}

const NENHUM: ItemAtivo = { lado: 'editor', aba: null, terminal: null, nome: null };

/**
 * O item ativo do projeto (`null` sem projeto). Projeto indisponível não tem item: a área principal mostra a área do
 * indisponível, e a barra de título fica só com o nome do projeto.
 */
export function useItemAtivo(projeto: ProjetoNaBarra | null): ItemAtivo {
  const editor = estadoDoEditor();
  const terminais = estadoDosTerminais();
  const abasDoEditor = useSyncExternalStore(editor.assinar, editor.obter);
  const abasDeTerminal = useSyncExternalStore(terminais.assinar, terminais.obter);
  const memoria = useEstadoDaLoja().memoriaDeFoco;
  if (projeto === null || projeto.estado === 'indisponivel') return NENHUM;

  const lado = ladoEmDestaque(projeto.interface.visao, memoria.get(projeto.id)?.lado ?? null);
  if (lado === 'editor') {
    const doProjeto = abasDoEditor.porProjeto.get(projeto.id);
    const aba = doProjeto?.abas.find((a) => a.id === doProjeto.ativaId) ?? null;
    return { lado, aba, terminal: null, nome: aba ? nomeEmTexto(aba.nome) : null };
  }
  const doProjeto = abasDeTerminal.porProjeto.get(projeto.id);
  const terminal = doProjeto?.abas.find((a) => a.id === doProjeto.ativaId) ?? null;
  return { lado, aba: null, terminal, nome: terminal ? nomeCompletoDaAba(terminal, terminal.titulo) : null };
}
