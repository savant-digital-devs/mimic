// A conta do perfil (R-17.12): o par (pasta do `gh`, login esperado). Pasta nula é a pasta padrão do `gh` ("Nenhum" e perfil sem
// `ghdir`); perfil que sumiu ou ficou inválido vai para a pasta vazia do Mimic (falha fechada) e não tem login esperado.
import type { Perfil } from '../../compartilhado/identidade';
import type { VisaoDosProjetos } from '../../compartilhado/projetos/visao';
import type { ServicoDePerfis } from './perfis';

export interface ContaDoPerfil {
  /** `GH_CONFIG_DIR` da conta; nulo = pasta padrão do `gh` (a variável não é definida). */
  pasta: string | null;
  ghuser: string | null;
  /** O perfil pedido não está na lista: a conta usa a pasta vazia. */
  perfilAusente: boolean;
}

export function contaDoPerfil(perfis: Pick<ServicoDePerfis, 'lista' | 'pastaDaConta'>, nome: string | null): ContaDoPerfil {
  if (nome === null) return { pasta: null, ghuser: null, perfilAusente: false };
  const perfil = perfis.lista().find((p) => p.nome === nome);
  return { pasta: perfis.pastaDaConta(nome), ghuser: perfil?.ghuser ?? null, perfilAusente: perfil === undefined };
}

/** As pastas do `gh` das contas: a padrão (`perfil` nulo) primeiro e a de cada perfil com `ghdir` válido agora; pasta repetida fica no primeiro perfil. */
export function pastasDoGh(perfis: Pick<ServicoDePerfis, 'lista' | 'pastaDaConta'>): Array<{ perfil: string | null; pasta: string | null }> {
  const lista: Array<{ perfil: string | null; pasta: string | null }> = [{ perfil: null, pasta: null }];
  for (const perfil of perfis.lista()) {
    if (perfil.ghdir === null || perfis.pastaDaConta(perfil.nome) !== perfil.ghdir) continue;
    if (lista.some((g) => g.pasta === perfil.ghdir)) continue;
    lista.push({ perfil: perfil.nome, pasta: perfil.ghdir });
  }
  return lista;
}

/**
 * R-17.19: o perfil que a migração pré-escolhe para "Geral": aquele cujo `ghuser` casa (sem diferenciar caixa, como o GitHub)
 * com todas as contas da D-281 dos projetos (`github-dos-projetos.json`). Sem conta nenhuma, com contas de logins diferentes
 * ou sem perfil desse login, `null` ("Nenhum"). Dois perfis com o mesmo `ghuser`: o primeiro do `perfis.conf`.
 */
export function perfilDasContasDaMigracao(perfis: readonly Perfil[], logins: readonly string[]): string | null {
  const distintos = new Set(logins.map((login) => login.toLowerCase()));
  if (distintos.size !== 1) return null;
  const [login] = distintos;
  return perfis.find((p) => p.ghuser !== null && p.ghuser.toLowerCase() === login)?.nome ?? null;
}

/** A conta do `gh` de um projeto, pelo workspace dele: o perfil (só o nome) e a pasta do `gh` (nula = a pasta padrão). */
export interface ContaDoProjeto {
  perfil: string | null;
  pasta: string | null;
}

/**
 * R-17.12: a conta do perfil do workspace do projeto, resolvida agora (o `ghdir` é revalidado no uso). Perfil inválido, recusado
 * ou que sumiu dá a pasta vazia do Mimic (falha fechada); projeto da visão cujo workspace não está nela também (o perfil dele é
 * desconhecido, nunca "Nenhum"). Projeto fora da visão (o provisório do artefato de teste): sem perfil.
 * Serve aos terminais (cada início, também no "Reiniciar"), às sessões do Kaiser e às chamadas do Mimic ao `gh` para o projeto
 * (painel de PR).
 */
export function contaDoProjeto(perfis: Pick<ServicoDePerfis, 'pastaDaConta' | 'pastaVazia'>, visao: Pick<VisaoDosProjetos, 'projetos' | 'workspaces'>, projetoId: string): ContaDoProjeto {
  const projeto = visao.projetos.find((p) => p.id === projetoId);
  if (!projeto) return { perfil: null, pasta: null };
  const workspace = visao.workspaces.find((w) => w.id === projeto.workspaceId);
  if (!workspace) return { perfil: null, pasta: perfis.pastaVazia() };
  return { perfil: workspace.perfil, pasta: perfis.pastaDaConta(workspace.perfil) };
}
