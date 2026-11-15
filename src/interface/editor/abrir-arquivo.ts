// Abrir um arquivo do projeto no editor (R-02.3, R-03.5): o caminho único de quem abre (hoje a árvore; depois "abrir pelo
// nome", "Problemas", definição). Abre a aba ou ativa a que já existe, muda a visão Terminal para Editor (R-06.5; em Dividir
// nada muda) e leva o foco ao editor. Falha vira aviso, sem aba vazia.
import { EditorView } from '@codemirror/view';
import { motivoDe } from '../../compartilhado/erros';
import { ARQUIVO_GRANDE_DEMAIS, falhaAoAbrirArquivo, falhaAoMostrarNoExplorer, MOSTRAR_NO_EXPLORER } from '../../compartilhado/textos';
import type { ProjetoNaBarra } from '../estado/contrato';
import type { Loja } from '../estado/loja';
import { pedirFoco } from '../foco/foco-pendente';
import { motivoDoCodigo } from '../terminal/servicos-da-sessao';
import { nomeDoRelativo } from './estado-do-editor';
import { estadoDoEditor } from './fonte-do-editor';

export interface OpcoesDeAbrir {
  /**
   * O aviso no lugar de "Não foi possível abrir" quando o principal responde que o caminho resolve para fora do projeto: o
   * link do preview de Markdown mostra "Link bloqueado" (R-11.4).
   */
  avisoDeForaDoProjeto?: string;
  /** Linha e coluna (a partir de 0, como o protocolo de linguagem) onde o cursor fica: ir para definição e referências (R-15.2). */
  ponto?: { linha: number; coluna: number };
}

/**
 * Depois de a aba entrar no editor (o efeito de troca roda antes do próximo quadro): o cursor no ponto, com a linha no meio
 * da tela. Linha ou coluna além do texto ficam presas ao fim.
 */
export function porCursorNoPonto(abaId: string, ponto: { linha: number; coluna: number }): void {
  const armazem = estadoDoEditor();
  requestAnimationFrame(() => {
    const estado = armazem.estadoDe(abaId);
    if (!estado) return;
    const linha = estado.doc.line(Math.min(Math.max(0, ponto.linha) + 1, estado.doc.lines));
    const posicao = Math.min(linha.from + Math.max(0, ponto.coluna), linha.to);
    armazem.transacionar(abaId, () => ({ selection: { anchor: posicao }, effects: EditorView.scrollIntoView(posicao, { y: 'center' }) }));
  });
}

/** A aba já está no armazém (biblioteca, aba existente): mostra a visão Editor, leva o foco ao texto e põe o cursor no ponto. */
export function mostrarAba(loja: Loja, projetoId: string, abaId: string, ponto?: { linha: number; coluna: number }): void {
  const { projetos, ativoId } = loja.obter().projetos;
  const atual = projetos.find((p) => p.id === projetoId);
  if (!atual || ativoId !== projetoId) return;
  estadoDoEditor().ativar(projetoId, abaId);
  if (atual.interface.visao === 'terminal') void loja.mudarInterface(projetoId, { visao: 'editor' });
  if (ponto) porCursorNoPonto(abaId, ponto);
  pedirFoco({ regiao: 'editor', elemento: 'codigo' });
}

export async function abrirArquivo(loja: Loja, projeto: Pick<ProjetoNaBarra, 'id' | 'pastaId'>, relativo: string, opcoes: OpcoesDeAbrir = {}): Promise<void> {
  const resultado = await estadoDoEditor().abrir(projeto, relativo);
  if (resultado.tipo === 'falha' && resultado.codigo === 'FORA_DO_PROJETO' && opcoes.avisoDeForaDoProjeto !== undefined) {
    loja.avisar(opcoes.avisoDeForaDoProjeto);
    return;
  }
  if (resultado.tipo === 'falha') {
    loja.avisarErro(falhaAoAbrirArquivo(nomeDoRelativo(relativo), motivoDoCodigo(resultado.codigo)));
    return;
  }
  if (resultado.tipo === 'grande-demais') {
    // R-03.5: acima de 50 MiB não abre aba; o aviso leva a ação "Mostrar no Explorer".
    const arquivo = { projetoId: projeto.id, pastaId: projeto.pastaId, relativo: resultado.relativo };
    loja.avisarErro(ARQUIVO_GRANDE_DEMAIS, {
      rotulo: MOSTRAR_NO_EXPLORER,
      executar: () => void window.mimic.arvore.mostrarNoExplorer(arquivo).catch(() => loja.avisarErro(falhaAoMostrarNoExplorer(motivoDe('INESPERADO')))),
    });
    return;
  }
  // A resposta pode chegar depois de a pessoa trocar de projeto: a aba fica aberta lá, e a tela de agora não muda.
  const { projetos, ativoId } = loja.obter().projetos;
  const atual = projetos.find((p) => p.id === projeto.id);
  if (!atual || ativoId !== projeto.id) return;
  if (atual.interface.visao === 'terminal') void loja.mudarInterface(projeto.id, { visao: 'editor' });
  if (opcoes.ponto) porCursorNoPonto(resultado.abaId, opcoes.ponto);
  // O texto do editor; na aba sem editor (binário), o alvo padrão da região (o botão dela).
  pedirFoco({ regiao: 'editor', elemento: 'codigo' });
}
