// De onde a árvore lê: a `PortaDaArvore` ligada às funções fixas de `window.mimic` (`arvore.listarPasta`,
// `arvore.atualizar`, `arvore.estadoDaObservacao` e o evento `arvore.mudou`) e o armazém único da página (D-149). No
// artefato de teste há uma comporta: a ponte de teste segura as respostas de leitura de pasta (`segurarArvore`) para o
// teste ver o estado "carregando" (R-06.10) e as solta depois (`liberarArvore`). No build de uso diário a comporta some com
// `__MIMIC_TESTE__`.
//
// `listarPrimeiroNivel` (canal antigo `arvore.listar`) só serve à árvore mínima e sai com ela na tarefa 11 do plano 04.
import type { ApiMimic } from '../../compartilhado/canais';
import type { Resultado } from '../../compartilhado/erros';
import { criarEstadoDaArvore, type EstadoDaArvore } from './estado-da-arvore';
import type { PortaDaArvore } from './porta-da-arvore';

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

/** Só no artefato de teste: espera a comporta abrir antes de entregar a resposta. */
async function passarPelaComporta<T>(resposta: T): Promise<T> {
  if (__MIMIC_TESTE__ && segurando) await new Promise<void>((soltar) => esperando.push(soltar));
  return resposta;
}

/** O primeiro nível da pasta do projeto (árvore mínima, canal antigo). */
export async function listarPrimeiroNivel(projetoId: string, pastaId: string): Promise<Resultado<ListagemDaArvore>> {
  return passarPelaComporta(await window.mimic.arvore.listar({ projetoId, pastaId, relativo: '' }));
}

/** A porta do estado da árvore sobre a ponte do preload: cada método chama a função fixa do canal (nunca pelo nome). */
export function portaDoPrincipal(api: ApiMimic): PortaDaArvore {
  return {
    listarPasta: async (e) => passarPelaComporta(await api.arvore.listarPasta(e)),
    atualizar: (e) => api.arvore.atualizar(e),
    estadoDaObservacao: (e) => api.arvore.estadoDaObservacao(e),
    aoMudar: (ouvinte) => api.aoEvento.arvore.mudou(ouvinte),
  } satisfies PortaDaArvore;
}

let unico: EstadoDaArvore | null = null;

/** O armazém da árvore da página: um só, criado na primeira chamada. */
export function estadoDaArvore(): EstadoDaArvore {
  unico ??= criarEstadoDaArvore(portaDoPrincipal(window.mimic));
  return unico;
}
