// D-271: as skills de verdade, lidas de `.claude/skills/<nome>/SKILL.md` (do projeto e global), mais as do Mimic (como a
// testar-fluxo) que ainda não estão instaladas e podem ser instaladas com um clique.
import { textoDoYaml } from './agentes-arquivo';
import type { Persona } from './agentes-dados';
import { motivoDaFalha, type EscopoDoArquivo, type PortaDosArquivos } from './arquivos-do-claude';
import { SKILLS, type Skill } from './skills-dados';

/** As skills que vêm com o Mimic: o conteúdo pronto para instalar. */
// Só a testar-fluxo: a publicar-versao dos exemplos é do próprio repositório do Mimic. Uso real ainda não é medido (usos 0).
export const SKILLS_DO_MIMIC: readonly Skill[] = SKILLS.filter((s) => s.origem === 'mimic' && s.nome === 'testar-fluxo').map((s) => ({ ...s, usos: 0 }));

/** name, description e allowed-tools do frontmatter (valores de uma linha). */
function camposDaSkill(texto: string): { name?: string; description?: string; ferramentas: string[] } {
  const bloco = /^---\r?\n([\s\S]*?)\r?\n---/.exec(texto);
  const campos: Record<string, string> = {};
  for (const linha of (bloco?.[1] ?? '').split(/\r?\n/)) {
    const par = /^([A-Za-z][\w-]*):(.*)$/.exec(linha);
    if (par) campos[par[1] ?? ''] = textoDoYaml(par[2] ?? '');
  }
  const ferramentas = (campos['allowed-tools'] ?? '')
    .split(/[,\s]+/)
    .map((f) => f.trim())
    .filter(Boolean);
  return { name: campos['name'], description: campos['description'], ferramentas };
}

/** A skill a partir do SKILL.md; `personas` são os nomes das personas que a citam no contexto. */
export function skillDoArquivo(item: { escopo: EscopoDoArquivo; nome: string; texto: string }, personas: readonly Persona[]): Skill {
  const campos = camposDaSkill(item.texto);
  const descricao = campos.description ?? '';
  return {
    nome: item.nome,
    descricao,
    origem: item.escopo,
    quandoAcionada: descricao,
    ferramentas: campos.ferramentas,
    personas: personas.filter((p) => p.contexto.skills.includes(item.nome)).map((p) => p.nome),
    usos: 0,
    conteudo: item.texto,
  };
}

/** As skills instaladas (projeto primeiro) e as do Mimic que ainda não estão instaladas em nenhum lugar. `null` se falhou. */
export async function carregarSkills(porta: PortaDosArquivos, projetoId: string | null, personas: readonly Persona[]): Promise<Skill[] | null> {
  const resposta = await porta.listar({ projetoId, tipo: 'skill' });
  if (!resposta.ok) return null;
  const instaladas = resposta.valor.itens.map((item) => skillDoArquivo(item, personas));
  const nomes = new Set(instaladas.map((s) => s.nome));
  const doMimic = SKILLS_DO_MIMIC.filter((s) => !nomes.has(s.nome)).map((s) => ({ ...s, personas: personas.filter((p) => p.contexto.skills.includes(s.nome)).map((p) => p.nome) }));
  return [...instaladas, ...doMimic];
}

export type ResultadoDaSkill = { ok: true } | { ok: false; motivo: string };

/** Grava o SKILL.md no escopo pedido (instalar uma skill do Mimic ou criar uma nova). */
export async function gravarSkill(porta: PortaDosArquivos, projetoId: string | null, nome: string, escopo: EscopoDoArquivo, texto: string): Promise<ResultadoDaSkill> {
  const resposta = await porta.gravar({ projetoId, tipo: 'skill', escopo, nome, texto });
  return resposta.ok ? { ok: true } : { ok: false, motivo: motivoDaFalha(resposta.erro.codigo) };
}

/** Apaga o SKILL.md da skill instalada (a pasta só some se ficar vazia). */
export async function apagarSkill(porta: PortaDosArquivos, projetoId: string | null, skill: Skill): Promise<ResultadoDaSkill> {
  if (skill.origem === 'mimic') return { ok: false, motivo: 'Esta skill vem com o Mimic e não está instalada.' };
  const resposta = await porta.apagar({ projetoId, tipo: 'skill', escopo: skill.origem, nome: skill.nome });
  return resposta.ok || resposta.erro.codigo === 'NAO_ENCONTRADO' ? { ok: true } : { ok: false, motivo: motivoDaFalha(resposta.erro.codigo) };
}
