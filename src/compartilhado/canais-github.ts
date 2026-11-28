// D-281, F-17: canais das contas do GitHub, que são as contas logadas no `gh` da pessoa, por pasta do `gh` (a padrão e a de
// cada perfil com `ghdir`). A interface manda só o nome do perfil e o login; nunca caminho, token nem comando. O Mimic não
// guarda credencial nem troca a conta ativa: listar, conectar e sair são do próprio `gh`, na pasta do perfil.
import { z } from 'zod';
import { definirCanal } from './definir';

/** Login do GitHub: letras, números e hífen, sem começar por hífen. */
export const LoginDoGithub = z
  .string()
  .min(1)
  .max(39)
  .regex(/^[A-Za-z0-9][A-Za-z0-9-]*$/);

export const ContaDoGithub = z.strictObject({
  login: LoginDoGithub,
  /** A conta ativa da pasta do `gh`: a que o `gh` usa com essa pasta. */
  ativa: z.boolean(),
  /** `false`: o `gh` diz que o login não vale mais (entre de novo). */
  valida: z.boolean(),
});
export type ContaDoGithub = z.infer<typeof ContaDoGithub>;

/** O nome de um perfil do `perfis.conf` (R-17.14: até 200 caracteres); nulo é a pasta padrão do `gh`. */
export const PerfilDasContas = z.string().min(1).max(200).nullable();

export const EstadoDasContasDoGithub = z.strictObject({
  /** `sem-gh`: o GitHub CLI não está instalado. */
  gh: z.enum(['ok', 'sem-gh']),
  /** As contas de cada pasta do `gh`: a padrão (`perfil` nulo) primeiro e a de cada perfil com pasta própria. */
  perfis: z.array(z.strictObject({ perfil: PerfilDasContas, contas: z.array(ContaDoGithub).max(20) })).max(64),
  /** O login em andamento pelo navegador: o perfil e o código para colar em github.com/login/device. */
  conectando: z.strictObject({ perfil: PerfilDasContas, codigo: z.string().max(20), endereco: z.string().max(100) }).nullable(),
  /** O motivo da última ação que não deu certo. */
  erro: z.string().max(300).nullable(),
});
export type EstadoDasContasDoGithub = z.infer<typeof EstadoDasContasDoGithub>;

const SEM_PROJETO = {
  'projeto-inexistente': 'as contas do gh são da pessoa, não de um projeto',
  'fora-do-projeto': 'não recebe caminho',
} as const;

/** `soPadrao`: só a pasta padrão do `gh` (a barra de status); sem ele, a padrão e a de cada perfil (Contas e consumo). */
export const githubContas = definirCanal('github.contas', z.strictObject({ soPadrao: z.literal(true).optional() }), EstadoDasContasDoGithub, {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
  naoSeAplica: { ...SEM_PROJETO, 'recurso-inexistente': 'sem contas é lista vazia' },
});

/** `sair` tira a conta da pasta do `gh` do perfil; `conectar` abre o login pelo navegador nessa pasta. Não há troca de conta. */
export const githubAgir = definirCanal(
  'github.agir',
  z.union([
    z.strictObject({ acao: z.literal('sair'), perfil: PerfilDasContas, login: LoginDoGithub }),
    z.strictObject({ acao: z.literal('conectar'), perfil: PerfilDasContas }),
    z.strictObject({ acao: z.literal('cancelar') }),
  ]),
  z.null(),
  { casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'], naoSeAplica: { ...SEM_PROJETO, 'recurso-inexistente': 'perfil que sumiu e conta que não existe aparecem no erro de github.contas' } },
);

export const CANAIS_DO_GITHUB = [githubContas, githubAgir] as const;
