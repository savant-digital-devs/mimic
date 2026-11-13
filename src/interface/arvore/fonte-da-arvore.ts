// De onde a árvore mínima lê o primeiro nível: `arvore.listar` (D-125), pela função fixa de `window.mimic`. No artefato de
// teste há uma comporta: a ponte de teste segura as respostas (`segurarArvore`) para o teste ver o estado "carregando"
// (R-06.10) e as solta depois (`liberarArvore`). No build de uso diário a comporta some com `__MIMIC_TESTE__`.
import type { Resultado } from '../../compartilhado/erros';

export interface ItemDaArvore {
  nome: string;
  tipo: 'arquivo' | 'pasta' | 'outro';
}

export interface ListagemDaArvore {
  itens: ItemDaArvore[];
  total: number;
}

let segurando = false;
const esperando: Array<() => void> = [];

export const comportaDaArvore = {
  segurar(): void {
    segurando = true;
  },
  liberar(): void {
    segurando = false;
    for (const soltar of esperando.splice(0)) soltar();
  },
};

/** O primeiro nível da pasta do projeto. */
export async function listarPrimeiroNivel(projetoId: string, pastaId: string): Promise<Resultado<ListagemDaArvore>> {
  const resposta = await window.mimic.arvore.listar({ projetoId, pastaId, relativo: '' });
  if (__MIMIC_TESTE__ && segurando) await new Promise<void>((soltar) => esperando.push(soltar));
  return resposta;
}
