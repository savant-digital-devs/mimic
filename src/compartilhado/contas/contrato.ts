// D-277: as contas de IA (Claude Code e Codex) como o principal as mostra à interface. Nunca leva token, caminho nem
// conteúdo dos arquivos de login: só o que a pessoa vê (apelido, e-mail, plano, limites e o estado).
import { z } from 'zod';
import { LIMITE_DO_APELIDO } from './limites';

export const PROVEDORES_DE_CONTA = ['claude', 'codex'] as const;
export const IdDoProvedor = z.enum(PROVEDORES_DE_CONTA);
export type IdDoProvedor = z.infer<typeof IdDoProvedor>;

export { LIMITE_DO_APELIDO };
export const Apelido = z
  .string()
  .trim()
  .min(1)
  .max(LIMITE_DO_APELIDO)
  .regex(/^[^\p{Cc}]+$/u);

export const IdDaConta = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

/** Um limite de uso: quanto já foi gasto (0 a 100) e quando zera (milissegundos desde 1970), se o provedor disse. */
export const Limite = z.strictObject({ percentual: z.number().min(0).max(100), reiniciaEm: z.number().int().nullable() });
export type Limite = z.infer<typeof Limite>;

/**
 * - `conectada`: logada, com os limites lidos (ou o último que deu para ler, em `lidoEm`).
 * - `conectando`: o login está aberto no navegador.
 * - `sem-login`: a pasta da conta não tem login (nunca entrou, saiu ou o login falhou).
 * - `expirada`: o provedor recusou o login guardado; é preciso entrar de novo.
 * - `sem-programa`: o Claude Code ou o Codex não está instalado, então não dá para entrar.
 * - `sem-resposta`: o provedor não respondeu (sem internet ou fora do ar); os limites, se houver, são os da última leitura.
 */
export const EstadoDaConta = z.enum(['conectada', 'conectando', 'sem-login', 'expirada', 'sem-programa', 'sem-resposta']);
export type EstadoDaConta = z.infer<typeof EstadoDaConta>;

export const SituacaoDaConta = z.strictObject({
  id: IdDaConta,
  provedor: IdDoProvedor,
  apelido: z.string().max(LIMITE_DO_APELIDO),
  /** A conta do próprio sistema (`~/.claude` ou `~/.codex`), a que o Claude Code e o Codex usam fora do Mimic. */
  padrao: z.boolean(),
  /** A conta que o Kaiser usa (uma por provedor). */
  ativa: z.boolean(),
  estado: EstadoDaConta,
  email: z.string().max(320).nullable(),
  plano: z.string().max(40).nullable(),
  /** A janela curta (5 h): a "sessão atual" do Claude e a janela primária do Codex. */
  sessao: Limite.nullable(),
  /** O limite semanal (7 dias), de todos os modelos. */
  semana: Limite.nullable(),
  /** O limite semanal de um modelo só, quando o provedor tem (no Claude: Opus ou Sonnet). */
  semanaDoModelo: z.strictObject({ modelo: z.string().max(40), percentual: z.number().min(0).max(100), reiniciaEm: z.number().int().nullable() }).nullable(),
  /** Quando os limites foram lidos (milissegundos desde 1970), ou `null` se nunca foram. */
  lidoEm: z.number().int().nullable(),
});
export type SituacaoDaConta = z.infer<typeof SituacaoDaConta>;
