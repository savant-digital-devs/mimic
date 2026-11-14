// As ações do menu de contexto da árvore (plano 04, tarefa 9, D-152): cada uma chama a função fixa de `window.mimic.arvore` e
// não muda a tela (sem otimismo, como a D-134 (3)). A interface manda só `projetoId` + `pastaId` + relativo; quem monta o
// caminho absoluto e copia é o principal (D-050). A recusa do principal chega pela lista de avisos dele.
import type { ApiMimic } from '../../compartilhado/canais';
import type { FormaDoCaminho } from '../../compartilhado/arvore/contrato';
import type { Resultado } from '../../compartilhado/erros';

export interface AcoesDaArvore {
  copiarCaminho(e: { projetoId: string; pastaId: string; relativo: string; forma: FormaDoCaminho }): Promise<Resultado<null>>;
  mostrarNoExplorer(e: { projetoId: string; pastaId: string; relativo: string }): Promise<Resultado<null>>;
  atualizar(e: { projetoId: string; pastaId: string }): Promise<Resultado<null>>;
}

export function acoesDoPrincipal(api: ApiMimic): AcoesDaArvore {
  return {
    copiarCaminho: (e) => api.arvore.copiarCaminho(e),
    mostrarNoExplorer: (e) => api.arvore.mostrarNoExplorer(e),
    atualizar: (e) => api.arvore.atualizar(e),
  };
}
