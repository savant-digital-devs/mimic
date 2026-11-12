import { win32 } from 'node:path';
import type { CorDeProjeto } from '../../compartilhado/projetos/cores';
import { nomeSeguro, proximaCor } from '../../compartilhado/projetos/regras';
import type { ProjetoGravado, Projetos } from './esquemas';

// Carga saneada de `projetos.json` (I6): o que o esquema aceitou campo a campo ainda pode ser incoerente entre projetos.
// Uma regra por caso, nesta ordem; cada correção acrescenta o caminho (como `projetos[2].aberto`) em `descartados`, sem o valor.
// O índice é o da lista já lida pelo esquema. A pasta de dados do Mimic gravada como projeto é tratada no serviço, que conhece
// a chave dela. Nenhum projeto é removido, exceto o de id repetido: fechar guarda nome e cor (D-064).

export interface CargaSaneada {
  projetos: Projetos;
  descartados: string[];
  mudou: boolean;
}

/** Forma comparável de um caminho: normalizado, sem a barra final, sem caixa. */
export function comparavel(caminho: string): string {
  const normalizado = win32.normalize(caminho).replace(/[\\/]+$/, '');
  return normalizado.toLowerCase();
}

/** Como `a` está para `b`, por componente (`C:\codigo` não contém `C:\codigo2`): igual, dentro, contém ou nada. */
function relacao(a: string, b: string): RelacaoEntrePastas {
  if (a === b) return 'igual';
  if (a.startsWith(`${b}\\`)) return 'dentro';
  if (b.startsWith(`${a}\\`)) return 'contem';
  return null;
}

export type RelacaoEntrePastas = 'igual' | 'dentro' | 'contem' | null;

/** Uma pasta para comparar: caminho de exibição e chave (a atual ou a `ultimaChave`), os dois já em forma `comparavel`. */
export interface ReferenciaDePasta {
  caminho: string;
  chave: string | null;
}
type Referencias = ReferenciaDePasta[];
const referenciasDe = (projeto: ProjetoGravado): Referencias =>
  projeto.pastas.map((p) => ({ caminho: comparavel(p.caminho), chave: p.ultimaChave === null ? null : comparavel(p.ultimaChave) }));
/**
 * Mesma pasta ou aninhada, em níveis (D-107): com chave dos dois lados, só as chaves valem; senão, o caminho de exibição sem
 * caixa. Regra única da carga e do serviço (`abrirCaminho`, `localizar`), para os dois concordarem mesmo com unidade remapeada.
 */
export const relacaoEntrePastas = (a: ReferenciaDePasta, b: ReferenciaDePasta): RelacaoEntrePastas =>
  a.chave !== null && b.chave !== null ? relacao(a.chave, b.chave) : relacao(a.caminho, b.caminho);
const pastasConflitam = (a: ReferenciaDePasta, b: ReferenciaDePasta): boolean => relacaoEntrePastas(a, b) !== null;
const conflitam = (a: Referencias, b: Referencias): boolean => a.some((x) => b.some((y) => pastasConflitam(x, y)));

/**
 * Regra única da cor (vale nas tarefas 5, 7 e 15): projeto aberto com cor nula recebe a menor cor livre entre as cores válidas
 * dos abertos, atribuída em ordem da barra, contando as já atribuídas; com as 8 em uso, `proximaCor` (a menos usada).
 */
export function atribuirCores<P extends { aberto: boolean; cor: CorDeProjeto | null }>(projetos: readonly P[]): P[] {
  const emUso: CorDeProjeto[] = projetos.flatMap((p) => (p.aberto && p.cor !== null ? [p.cor] : []));
  return projetos.map((p) => {
    if (!p.aberto || p.cor !== null) return p;
    const cor = proximaCor(emUso);
    emUso.push(cor);
    return { ...p, cor };
  });
}

export function sanearProjetos(lido: Projetos, descartados: string[]): CargaSaneada {
  const acusados = [...descartados];
  const acusar = (caminho: string): void => {
    if (!acusados.includes(caminho)) acusados.push(caminho);
  };
  let mudou = false;

  // 1. Id repetido: fica o primeiro. O índice acusado é o da lista lida; os demais índices continuam os da lista lida.
  const ids = new Set<string>();
  const unicos: { projeto: ProjetoGravado; indice: number }[] = [];
  lido.projetos.forEach((projeto, indice) => {
    if (ids.has(projeto.id)) {
      acusar(`projetos[${indice}]`);
      mudou = true;
      return;
    }
    ids.add(projeto.id);
    unicos.push({ projeto, indice });
  });

  // 2. Nome (D-109), de abertos e fechados: o nome guardado volta ao reabrir.
  let itens = unicos.map(({ projeto, indice }) => {
    const nome = nomeSeguro(projeto.nomeExibicao, projeto.pastas[0]?.caminho ?? '');
    if (nome === projeto.nomeExibicao) return { projeto, indice };
    acusar(`projetos[${indice}].nomeExibicao`);
    mudou = true;
    return { projeto: { ...projeto, nomeExibicao: nome }, indice };
  });

  // 3. Aberto sem pasta válida; 4. mesma pasta ou pasta aninhada em outro aberto anterior na ordem da barra.
  const abertosAceitos: Referencias[] = [];
  itens = itens.map(({ projeto, indice }) => {
    if (!projeto.aberto) return { projeto, indice };
    const referencias = referenciasDe(projeto);
    if (projeto.pastas.length > 0 && !abertosAceitos.some((aceito) => conflitam(aceito, referencias))) {
      abertosAceitos.push(referencias);
      return { projeto, indice };
    }
    acusar(`projetos[${indice}].aberto`);
    mudou = true;
    return { projeto: { ...projeto, aberto: false }, indice };
  });

  // 5. Regra única da cor.
  const coloridos = atribuirCores(itens.map((i) => i.projeto));
  itens = itens.map((item, posicao) => {
    const projeto = coloridos[posicao]!;
    if (projeto === item.projeto) return item;
    acusar(`projetos[${item.indice}].cor`);
    mudou = true;
    return { ...item, projeto };
  });

  // 6. Ativo inexistente ou fechado → null (o serviço aplica R-01.7).
  let projetoAtivoId = lido.projetoAtivoId;
  if (projetoAtivoId !== null && !itens.some(({ projeto }) => projeto.id === projetoAtivoId && projeto.aberto)) {
    projetoAtivoId = null;
    acusar('projetoAtivoId');
    mudou = true;
  }

  if (!mudou) return { projetos: lido, descartados: acusados, mudou };
  return { projetos: { ...lido, projetoAtivoId, projetos: itens.map((i) => i.projeto) }, descartados: acusados, mudou };
}

/** `sanearProjetos` na forma da opção `sanear` do `Armazem`: a carga já sai saneada na primeira gravação. */
export function saneamentoNaLeitura(valor: Projetos, descartados: string[]): { valor: Projetos; descartados: string[] } {
  const saneado = sanearProjetos(valor, descartados);
  return { valor: saneado.projetos, descartados: saneado.descartados };
}
