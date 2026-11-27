// D-287: as equipes do Kaiser na aba Agentes e personas, como organograma: o líder no topo e os capitães abaixo. A base (os
// Maculados) existe só para executar e não aparece. Persona sem equipe fica num grupo à parte.
import type { Persona } from './agentes-dados';

export interface Equipe {
  id: string;
  lider: Persona | null;
  capitaes: readonly Persona[];
}

export interface Organograma {
  equipes: readonly Equipe[];
  semEquipe: readonly Persona[];
}

const porNome = (a: Persona, b: Persona) => a.nome.localeCompare(b.nome, 'pt-BR');

/** A ordem do fluxo do Kaiser: produto descobre e planeja, desenvolvimento executa, QA valida. As outras vêm depois. */
const ORDEM_DAS_EQUIPES = ['produto', 'desenvolvimento', 'qa', 'vazio'];
const posicao = (id: string) => {
  const i = ORDEM_DAS_EQUIPES.indexOf(id);
  return i === -1 ? ORDEM_DAS_EQUIPES.length : i;
};

export function montarOrganograma(personas: readonly Persona[]): Organograma {
  const ids = [...new Set(personas.flatMap((p) => (p.equipe && p.equipe.nivel !== 'base' ? [p.equipe.id] : [])))];
  const equipes = ids
    .map((id) => {
      const da = personas.filter((p) => p.equipe?.id === id);
      return {
        id,
        lider: da.find((p) => p.equipe?.nivel === 'lider') ?? null,
        capitaes: da.filter((p) => p.equipe?.nivel === 'capitao').sort(porNome),
      };
    })
    .sort((a, b) => posicao(a.id) - posicao(b.id) || a.id.localeCompare(b.id, 'pt-BR'));
  return { equipes, semEquipe: personas.filter((p) => !p.equipe).sort(porNome) };
}
