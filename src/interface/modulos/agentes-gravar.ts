// D-271: carregar, gravar e apagar as personas como arquivos `.claude/agents/<nome>.md`.
import { lerArquivoDaPersona } from './agentes-arquivo';
import { gerarArquivoDaPersona, nomeDoArquivo, type Persona } from './agentes-dados';
import { motivoDaFalha, type PortaDosArquivos } from './arquivos-do-claude';

export type ResultadoDaPersona = { ok: true; persona: Persona } | { ok: false; motivo: string };

/** As personas do projeto (primeiro) e as globais, lidas do disco. `null` quando a listagem falhou. */
export async function carregarPersonas(porta: PortaDosArquivos, projetoId: string | null): Promise<Persona[] | null> {
  const resposta = await porta.listar({ projetoId, tipo: 'agente' });
  if (!resposta.ok) return null;
  return resposta.valor.itens.map((item) => ({ ...lerArquivoDaPersona(item.nome, item.escopo, item.texto), ...(item.avatar ? { foto: item.avatar } : {}) }));
}

/**
 * Grava a persona no arquivo do nome dela. Se o nome ou o escopo mudou, apaga o arquivo antigo depois de gravar o novo. Recusa
 * sobrescrever o arquivo de outra persona da lista.
 */
export async function gravarPersona(porta: PortaDosArquivos, projetoId: string | null, persona: Persona, outras: readonly Persona[]): Promise<ResultadoDaPersona> {
  if (!persona.nome.trim()) return { ok: false, motivo: 'Dê um nome à persona antes de salvar.' };
  const nome = nomeDoArquivo(persona.nome);
  const escopo = persona.escopo;
  const ocupado = outras.some((o) => o.id !== persona.id && o.arquivo?.escopo === escopo && o.arquivo.nome === nome);
  if (ocupado) return { ok: false, motivo: `Já existe uma persona ${escopo === 'global' ? 'global' : 'deste projeto'} gravada como ${nome}.md.` };
  const gravada = await porta.gravar({ projetoId, tipo: 'agente', escopo, nome, texto: gerarArquivoDaPersona(persona) });
  if (!gravada.ok) return { ok: false, motivo: motivoDaFalha(gravada.erro.codigo) };
  const antigo = persona.arquivo;
  if (antigo && (antigo.nome !== nome || antigo.escopo !== escopo)) {
    await porta.apagar({ projetoId, tipo: 'agente', escopo: antigo.escopo, nome: antigo.nome });
  }
  return { ok: true, persona: { ...persona, id: `${escopo}/${nome}`, arquivo: { escopo, nome } } };
}

/** Apaga o arquivo da persona (a persona que nunca foi salva só sai da lista). */
export async function apagarPersona(porta: PortaDosArquivos, projetoId: string | null, persona: Persona): Promise<{ ok: true } | { ok: false; motivo: string }> {
  if (!persona.arquivo) return { ok: true };
  const resposta = await porta.apagar({ projetoId, tipo: 'agente', escopo: persona.arquivo.escopo, nome: persona.arquivo.nome });
  if (!resposta.ok && resposta.erro.codigo !== 'NAO_ENCONTRADO') return { ok: false, motivo: motivoDaFalha(resposta.erro.codigo) };
  return { ok: true };
}
