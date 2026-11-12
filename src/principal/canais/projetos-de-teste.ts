// Registro de projetos de teste: a tabela projetoId -> pastaId -> raiz real que o canal `teste.lerRelativo` consulta.
// A interface só manda ids e caminho relativo; a raiz absoluta mora aqui, no principal. O teste monta a tabela pela
// variável de ambiente abaixo, que só é lida sob `if (__MIMIC_TESTE__)` (no artefato de uso diário nem o nome existe).
import { z } from 'zod';

export const NOME_DA_VARIAVEL_DE_PROJETOS = 'MIMIC_PROJETOS_DE_TESTE';

export type ProjetosDeTeste = ReadonlyMap<string, ReadonlyMap<string, string>>;

const RAIZ_ABSOLUTA = /^(?:[a-zA-Z]:[\\/]|\\\\[^\\/?.])/;
const Tabela = z.record(z.string(), z.record(z.string(), z.string().regex(RAIZ_ABSOLUTA)));

/** Lê a tabela da variável de ambiente (JSON). Ausente: vazia. Presente e inválida: erro, para o teste não rodar às cegas. */
export function lerProjetosDeTeste(env: NodeJS.ProcessEnv): ProjetosDeTeste {
  const texto = env[NOME_DA_VARIAVEL_DE_PROJETOS];
  if (texto === undefined || texto === '') return new Map();
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto);
  } catch {
    throw new Error(`${NOME_DA_VARIAVEL_DE_PROJETOS}: JSON inválido.`);
  }
  const analise = Tabela.safeParse(bruto);
  if (!analise.success) throw new Error(`${NOME_DA_VARIAVEL_DE_PROJETOS}: esperado { projetoId: { pastaId: "raiz absoluta" } }.`);
  return new Map(Object.entries(analise.data).map(([projeto, pastas]) => [projeto, new Map(Object.entries(pastas))]));
}
