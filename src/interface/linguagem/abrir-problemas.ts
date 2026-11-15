// Abrir a lista "Problemas" (R-15.2): pelo clique na contagem da barra de status. É uma aba especial na área do editor do
// projeto ativo, como a das configurações (a visão Terminal muda para Editor, como ao abrir um arquivo), e o foco vai ao
// primeiro item da lista.
import { estadoDoEditor } from '../editor/fonte-do-editor';
import type { ProjetoNaBarra } from '../estado/contrato';
import type { Loja } from '../estado/loja';
import { pedirFoco } from '../foco/foco-pendente';
import { FOCO_DA_LISTA_DE_PROBLEMAS } from './ListaDeProblemas';

export function abrirProblemas(loja: Loja, projeto: ProjetoNaBarra): void {
  estadoDoEditor().abrirProblemas(projeto);
  if (projeto.interface.visao === 'terminal') void loja.mudarInterface(projeto.id, { visao: 'editor' });
  pedirFoco({ regiao: 'editor', elemento: FOCO_DA_LISTA_DE_PROBLEMAS });
}
