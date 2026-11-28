// A conta do perfil (R-17.12): o par (pasta do `gh`, login esperado). Pasta nula é a pasta padrão do `gh` ("Nenhum" e perfil sem
// `ghdir`); perfil que sumiu ou ficou inválido vai para a pasta vazia do Mimic (falha fechada) e não tem login esperado.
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
