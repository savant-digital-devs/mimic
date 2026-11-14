// A porta por onde o estado da árvore fala com o principal (D-149): a mesma forma dos canais `arvore.*` e do evento
// `arvore.mudou` da tarefa 5. O estado só conhece esta interface; quem a liga ao `window.mimic` é `fonte-da-arvore.ts`
// (tarefa 8). A interface manda só `projetoId` + `pastaId` + relativo, nunca caminho absoluto (D-050).
import type { EstadoDaObservacao, ListagemDaPasta, MudancaDoProjeto } from '../../compartilhado/arvore/contrato';
import type { Resultado } from '../../compartilhado/erros';

export interface PortaDaArvore {
  listarPasta(e: { projetoId: string; pastaId: string; relativo: string }): Promise<Resultado<ListagemDaPasta>>;
  atualizar(e: { projetoId: string; pastaId: string }): Promise<Resultado<null>>;
  estadoDaObservacao(e: { projetoId: string; pastaId: string }): Promise<Resultado<{ estado: EstadoDaObservacao }>>;
  /** Assina `arvore.mudou`; devolve a função que cancela a assinatura. */
  aoMudar(ouvinte: (m: MudancaDoProjeto) => void): () => void;
}
