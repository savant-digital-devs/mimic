import { win32 } from 'node:path';
import type { CorDeProjeto } from '../../compartilhado/projetos/cores';
import { TEMAS_DO_PROJETO, type TemaDoProjeto } from '../../compartilhado/projetos/interface-do-projeto';
import { nomeSeguro, proximaCor } from '../../compartilhado/projetos/regras';
import { ICONE_PADRAO_DO_WORKSPACE, ID_DO_WORKSPACE_GERAL, NOME_DO_WORKSPACE_GERAL } from '../../compartilhado/workspaces';
import { NOME_PADRAO_DO_WORKSPACE } from '../../compartilhado/textos';
import type { ProjetoGravado, Projetos, WorkspaceGravado } from './esquemas';

// Carga saneada de `projetos.json` (I6): o que o esquema aceitou campo a campo ainda pode ser incoerente entre projetos.
// Uma regra por caso, nesta ordem (as de workspaces são as de R-17.20); cada correção acrescenta o caminho (como `projetos[2].aberto`) em `descartados`, sem o valor.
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
 * Regra única da cor (R-01.6; vale nas tarefas 5, 7 e 15): item aberto com cor nula recebe a menor cor livre entre as cores
 * válidas dos abertos do mesmo grupo, atribuída em ordem da barra, contando as já atribuídas; com as 8 em uso, `proximaCor` (a
 * menos usada). Sem `grupo`, todos são um grupo só (os workspaces entre si); com ele, os projetos de cada workspace (F-17).
 */
export function atribuirCores<P extends { aberto: boolean; cor: CorDeProjeto | null }>(itens: readonly P[], grupo: (item: P) => string | null = () => null): P[] {
  const emUso = new Map<string | null, CorDeProjeto[]>();
  const usadasNo = (item: P): CorDeProjeto[] => {
    const chave = grupo(item);
    let usadas = emUso.get(chave);
    if (usadas === undefined) {
      usadas = [];
      emUso.set(chave, usadas);
    }
    return usadas;
  };
  for (const item of itens) if (item.aberto && item.cor !== null) usadasNo(item).push(item.cor);
  return itens.map((item) => {
    if (!item.aberto || item.cor !== null) return item;
    const usadas = usadasNo(item);
    const cor = proximaCor(usadas);
    usadas.push(cor);
    return { ...item, cor };
  });
}

export const temaValido = (tema: unknown): TemaDoProjeto => ((TEMAS_DO_PROJETO as readonly unknown[]).includes(tema) ? (tema as TemaDoProjeto) : 'padrao');

/** Id livre para o "Geral" criado na carga: `geral`, ou `geral-2`, `geral-3`… se um workspace (fechado) já o usa. */
export function idDoGeral(usados: ReadonlySet<string>): string {
  if (!usados.has(ID_DO_WORKSPACE_GERAL)) return ID_DO_WORKSPACE_GERAL;
  for (let n = 2; ; n += 1) if (!usados.has(`${ID_DO_WORKSPACE_GERAL}-${n}`)) return `${ID_DO_WORKSPACE_GERAL}-${n}`;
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

  // 5 a 9. Workspaces (F-17, R-17.20). O ícone e o tema inválidos já voltaram ao padrão no esquema (o armazém os acusou).
  // 5. Workspace de id repetido: fica o primeiro. 6. Nome (D-109): sem grafema visível, o da pasta-raiz ou "Workspace".
  const idsDeWorkspace = new Set<string>();
  let workspaces: { workspace: WorkspaceGravado; indice: number }[] = [];
  lido.workspaces.forEach((workspace, indice) => {
    if (idsDeWorkspace.has(workspace.id)) {
      acusar(`workspaces[${indice}]`);
      mudou = true;
      return;
    }
    idsDeWorkspace.add(workspace.id);
    const nome = nomeSeguro(workspace.nome, workspace.pastaRaiz ?? NOME_PADRAO_DO_WORKSPACE);
    if (nome !== workspace.nome) {
      acusar(`workspaces[${indice}].nome`);
      mudou = true;
      workspaces.push({ workspace: { ...workspace, nome }, indice });
    } else workspaces.push({ workspace, indice });
  });
  const workspaceDe = (id: string | null) => (id === null ? undefined : workspaces.find((w) => w.workspace.id === id));

  // 7. Projeto aberto em workspace fechado reabre o workspace.
  for (const { projeto } of itens) {
    const dele = projeto.aberto ? workspaceDe(projeto.workspaceId) : undefined;
    if (dele === undefined || dele.workspace.aberto) continue;
    dele.workspace = { ...dele.workspace, aberto: true };
    acusar(`workspaces[${dele.indice}].aberto`);
    mudou = true;
  }

  // 8. Projeto aberto com workspace nulo ou desconhecido vai para o primeiro workspace aberto ou, sem nenhum, para um "Geral"
  // criado aqui (ícone pasta, tema do projeto ativo; a cor vem da regra no passo 9). Fechado fica como está (D-064).
  let criado: WorkspaceGravado | null = null;
  itens = itens.map(({ projeto, indice }) => {
    if (!projeto.aberto || workspaceDe(projeto.workspaceId) !== undefined) return { projeto, indice };
    let destino = workspaces.find((w) => w.workspace.aberto)?.workspace ?? criado;
    if (destino === null) {
      const ativo = itens.find((i) => i.projeto.id === lido.projetoAtivoId && i.projeto.aberto)?.projeto;
      criado = {
        id: idDoGeral(idsDeWorkspace),
        nome: NOME_DO_WORKSPACE_GERAL,
        icone: ICONE_PADRAO_DO_WORKSPACE,
        cor: null,
        tema: temaValido(ativo?.interface.tema),
        perfil: null,
        aberto: true,
        pastaRaiz: null,
        ultimoProjetoAtivoId: null,
      };
      destino = criado;
    }
    acusar(`projetos[${indice}].workspaceId`);
    mudou = true;
    return { projeto: { ...projeto, workspaceId: destino.id }, indice };
  });
  if (criado !== null) workspaces = [...workspaces, { workspace: criado, indice: lido.workspaces.length }];

  // 9. Cor do workspace: a regra de R-01.6 entre os workspaces abertos (a do criado não é acusada: ele não estava no arquivo).
  const coloridosW = atribuirCores(workspaces.map((w) => w.workspace));
  workspaces = workspaces.map((item, posicao) => {
    const workspace = coloridosW[posicao]!;
    if (workspace === item.workspace) return item;
    if (item.workspace !== criado) {
      acusar(`workspaces[${item.indice}].cor`);
      mudou = true;
    }
    return { ...item, workspace };
  });

  // 10. Regra única da cor dos projetos, entre os do mesmo workspace (R-01.6 alterada por F-17).
  const coloridos = atribuirCores(
    itens.map((i) => i.projeto),
    (projeto) => projeto.workspaceId,
  );
  itens = itens.map((item, posicao) => {
    const projeto = coloridos[posicao]!;
    if (projeto === item.projeto) return item;
    acusar(`projetos[${item.indice}].cor`);
    mudou = true;
    return { ...item, projeto };
  });

  // 11. Último projeto ativo de um workspace que não é um projeto aberto dele → nulo.
  workspaces = workspaces.map((item) => {
    const ultimo = item.workspace.ultimoProjetoAtivoId;
    if (ultimo === null || itens.some(({ projeto }) => projeto.id === ultimo && projeto.aberto && projeto.workspaceId === item.workspace.id)) return item;
    acusar(`workspaces[${item.indice}].ultimoProjetoAtivoId`);
    mudou = true;
    return { ...item, workspace: { ...item.workspace, ultimoProjetoAtivoId: null } };
  });

  // 12. Ativo inexistente ou fechado → null (o serviço aplica R-01.7).
  let projetoAtivoId = lido.projetoAtivoId;
  if (projetoAtivoId !== null && !itens.some(({ projeto }) => projeto.id === projetoAtivoId && projeto.aberto)) {
    projetoAtivoId = null;
    acusar('projetoAtivoId');
    mudou = true;
  }

  // 13. Workspace ativo que não é um aberto (ou nulo com algum aberto), ou que não é o do projeto ativo (o ativo, quando há,
  // é sempre do workspace ativo: R-17.5) → o do projeto ativo, ou o primeiro aberto.
  let workspaceAtivoId = lido.workspaceAtivoId;
  const abertosW = workspaces.filter((w) => w.workspace.aberto).map((w) => w.workspace);
  const doAtivo = itens.find(({ projeto }) => projeto.id === projetoAtivoId)?.projeto.workspaceId ?? null;
  const ativoForaDoWorkspace = projetoAtivoId !== null && abertosW.some((w) => w.id === doAtivo) && doAtivo !== workspaceAtivoId;
  if (ativoForaDoWorkspace || (!abertosW.some((w) => w.id === workspaceAtivoId) && !(workspaceAtivoId === null && abertosW.length === 0))) {
    workspaceAtivoId = abertosW.find((w) => w.id === doAtivo)?.id ?? abertosW[0]?.id ?? null;
    acusar('workspaceAtivoId');
    mudou = true;
  }

  if (!mudou) return { projetos: lido, descartados: acusados, mudou };
  return {
    projetos: { ...lido, projetoAtivoId, projetos: itens.map((i) => i.projeto), workspaceAtivoId, workspaces: workspaces.map((w) => w.workspace) },
    descartados: acusados,
    mudou,
  };
}

/** `sanearProjetos` na forma da opção `sanear` do `Armazem`: a carga já sai saneada na primeira gravação. */
export function saneamentoNaLeitura(valor: Projetos, descartados: string[]): { valor: Projetos; descartados: string[] } {
  const saneado = sanearProjetos(valor, descartados);
  return { valor: saneado.projetos, descartados: saneado.descartados };
}
