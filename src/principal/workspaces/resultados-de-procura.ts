// O resultado da procura fica no processo principal (R-17.8, D-050): a interface recebe nomes, `dono/repositório` e a situação
// de cada item, com um id; "Criar" devolve o id e os índices marcados, nunca caminhos. Uso único: o serviço de projetos toma o
// resultado ao criar o workspace (`ResultadosParaCriar`). Poucos guardados: o mais antigo sai quando passa do limite.
import { win32 } from 'node:path';
import { ehWorkspaceGeral } from '../../compartilhado/workspaces';
import type { ResultadosParaCriar } from '../projetos/servico';

export const MAXIMO_DE_RESULTADOS = 8;

export class ResultadosDeProcura implements ResultadosParaCriar {
  private readonly guardados = new Map<string, { raiz: string; pastas: readonly string[] }>();

  constructor(private readonly novoId: () => string) {}

  /** Guarda a raiz (a futura `pastaRaiz`) e as pastas na ordem dos itens mostrados; devolve o id. */
  guardar(raiz: string, pastas: readonly string[]): string {
    const id = this.novoId();
    this.guardados.set(id, { raiz, pastas: [...pastas] });
    while (this.guardados.size > MAXIMO_DE_RESULTADOS) this.guardados.delete(this.guardados.keys().next().value!);
    return id;
  }

  tomar(resultadoId: string): { raiz: string; pastas: readonly string[] } | null {
    const guardado = this.guardados.get(resultadoId) ?? null;
    this.guardados.delete(resultadoId);
    return guardado;
  }
}

/** A situação de uma pasta achada diante dos projetos abertos (pelo serviço de projetos). */
export type SituacaoDaPasta = { tipo: 'livre' } | { tipo: 'aberta'; workspaceId: string } | { tipo: 'recusa' };

export interface ItemDaProcura {
  nome: string;
  repositorio: string | null;
  situacao: 'livre' | 'em-geral' | 'em-outro';
  workspace?: { nome: string; pastaRaiz: string | null };
}

/** O que `pastas.procurar` devolve (sem caminho de pasta achada, D-050). */
export interface ProcuraFeita {
  resultadoId: string;
  /** O nome da pasta escolhida: o padrão do nome do workspace (R-17.9). */
  nome: string;
  itens: ItemDaProcura[];
  foraDeAnalise: number;
  pulados: number;
  parouNoTeto: boolean;
}

/**
 * Os itens do diálogo, na ordem das pastas: aberta em "Geral" é `em-geral` ("Mover de Geral"), aberta em outro workspace é
 * `em-outro` ("Já está no workspace <nome>", com a pasta-raiz para distinguir nomes repetidos); a recusa de R-01.4 sai da lista
 * e é contada em `recusadas`. `pastas` volta só com as que viraram item, na mesma ordem.
 */
export function montarItens(
  pastas: readonly string[],
  situacoes: readonly SituacaoDaPasta[],
  repositorios: readonly (string | null)[],
  workspaces: ReadonlyArray<{ id: string; nome: string; pastaRaiz: string | null }>,
): { itens: ItemDaProcura[]; pastas: string[]; recusadas: number } {
  const itens: ItemDaProcura[] = [];
  const aceitas: string[] = [];
  let recusadas = 0;
  pastas.forEach((pasta, i) => {
    const situacao = situacoes[i] ?? { tipo: 'recusa' };
    if (situacao.tipo === 'recusa') {
      recusadas += 1;
      return;
    }
    const base = { nome: win32.basename(pasta), repositorio: repositorios[i] ?? null };
    if (situacao.tipo === 'livre') itens.push({ ...base, situacao: 'livre' });
    else {
      const w = workspaces.find((x) => x.id === situacao.workspaceId);
      const workspace = w ? { nome: w.nome, pastaRaiz: w.pastaRaiz } : undefined;
      itens.push({ ...base, situacao: ehWorkspaceGeral(situacao.workspaceId) ? 'em-geral' : 'em-outro', ...(workspace ? { workspace } : {}) });
    }
    aceitas.push(pasta);
  });
  return { itens, pastas: aceitas, recusadas };
}
