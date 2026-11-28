// O que o diálogo "Novo workspace" (F-17, R-17.9) decide sem tela: as marcas da lista dos repositórios achados, o perfil
// pré-selecionado, o texto da situação de cada item e a cor padrão. Puro: sem DOM e sem canal, para ser testado sem janela.
import type { CorDeProjeto } from '../../compartilhado/projetos/cores';
import { proximaCor } from '../../compartilhado/projetos/regras';
import type { WorkspaceNaBarra } from '../../compartilhado/projetos/visao';
import { jaEstaNoWorkspace, MOVER_DE_GERAL } from '../../compartilhado/textos';

/** Um item de `pastas.procurar`: o nome da pasta, o `dono/repositório` do `origin` e a situação diante dos projetos abertos. */
export interface ItemAchado {
  nome: string;
  repositorio: string | null;
  situacao: 'livre' | 'em-geral' | 'em-outro';
  workspace?: { nome: string; pastaRaiz: string | null };
}

/** Um perfil válido do `perfis.conf`, como o diálogo o vê: o nome e os donos (`owner`) que ele cobre. */
export interface PerfilParaEscolha {
  nome: string;
  owners: readonly string[];
}

const marcavel = (item: ItemAchado): boolean => item.situacao !== 'em-outro';

/** Livre vem marcado; "Mover de Geral" desmarcado (e marcável); o aberto em outro workspace, bloqueado e desmarcado. */
export const marcasIniciais = (itens: readonly ItemAchado[]): boolean[] => itens.map((item) => item.situacao === 'livre');

/** "Marcar todos": todos os marcáveis, também os de "Geral"; nunca o bloqueado. */
export const marcarTodos = (itens: readonly ItemAchado[]): boolean[] => itens.map(marcavel);

export const desmarcarTodos = (itens: readonly ItemAchado[]): boolean[] => itens.map(() => false);

/** O dono do `origin` (`dono/repositório`), em minúsculas; sem `origin`, nenhum. */
function donoDe(item: ItemAchado): string | null {
  const dono = item.repositorio?.split('/')[0]?.trim().toLowerCase() ?? '';
  return dono === '' ? null : dono;
}

/**
 * R-17.9: o perfil cujo `owner` (sem distinguir caixa) casa com o dono do `origin` da maioria dos repositórios marcados: o que
 * cobre mais da metade dos marcados (os sem `origin` contam no total); empate, nenhum que chegue à maioria ou nenhum que case,
 * "Nenhum" (`null`).
 */
export function perfilPreSelecionado(itens: readonly ItemAchado[], marcas: readonly boolean[], perfis: readonly PerfilParaEscolha[]): string | null {
  const donos = itens.filter((_, i) => marcas[i] === true).map(donoDe);
  let melhor: string | null = null;
  let maior = 0;
  let empate = false;
  for (const perfil of perfis) {
    const owners = new Set(perfil.owners.map((o) => o.trim().toLowerCase()));
    const casados = donos.filter((dono) => dono !== null && owners.has(dono)).length;
    if (casados === 0) continue;
    if (casados > maior) {
      melhor = perfil.nome;
      maior = casados;
      empate = false;
    } else if (casados === maior) empate = true;
  }
  return empate || maior * 2 <= donos.length ? null : melhor;
}

const chaveDoNome = (nome: string): string => nome.trim().toLocaleLowerCase('pt-BR');

/**
 * O texto ao lado do item: "Mover de Geral"; "Já está no workspace <nome>", com a pasta-raiz quando outro workspace aberto tem o
 * mesmo nome (Review Focus); livre, nenhum.
 */
export function situacaoDoItem(item: ItemAchado, abertos: readonly Pick<WorkspaceNaBarra, 'nome'>[]): string | null {
  if (item.situacao === 'em-geral') return MOVER_DE_GERAL;
  if (item.situacao === 'livre') return null;
  const nome = item.workspace?.nome ?? '';
  const repetido = abertos.filter((w) => chaveDoNome(w.nome) === chaveDoNome(nome)).length > 1;
  return jaEstaNoWorkspace(nome, repetido ? (item.workspace?.pastaRaiz ?? null) : null);
}

/** R-17.9: a cor padrão pela regra de R-01.6 aplicada aos workspaces abertos. */
export const corPadraoDoWorkspace = (abertos: readonly Pick<WorkspaceNaBarra, 'cor'>[]): CorDeProjeto => proximaCor(abertos.map((w) => w.cor));
