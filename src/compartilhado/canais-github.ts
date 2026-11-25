// D-281: canais das contas do GitHub, que são as contas logadas no `gh` da pessoa. A interface manda só o login e o id do
// projeto; nunca token nem comando. O Mimic não guarda credencial: listar, trocar, conectar e sair são do próprio `gh`.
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
  /** A conta ativa do `gh`: a que o `gh` e o git (pelo `gh`) usam agora. */
  ativa: z.boolean(),
  /** `false`: o `gh` diz que o login não vale mais (entre de novo). */
  valida: z.boolean(),
});
export type ContaDoGithub = z.infer<typeof ContaDoGithub>;

export const EstadoDasContasDoGithub = z.strictObject({
  /** `sem-gh`: o GitHub CLI não está instalado. */
  gh: z.enum(['ok', 'sem-gh']),
  contas: z.array(ContaDoGithub).max(20),
  /** A conta escolhida para cada projeto (id do projeto → login). */
  projetos: z.record(z.string().max(128), LoginDoGithub),
  /** O login em andamento pelo navegador: o código para colar em github.com/login/device. */
  conectando: z.strictObject({ codigo: z.string().max(20), endereco: z.string().max(100) }).nullable(),
  /** O motivo da última ação que não deu certo. */
  erro: z.string().max(300).nullable(),
});
export type EstadoDasContasDoGithub = z.infer<typeof EstadoDasContasDoGithub>;

const SEM_PROJETO = {
  'projeto-inexistente': 'as contas do gh são da pessoa, não de um projeto',
  'fora-do-projeto': 'não recebe caminho',
} as const;

export const githubContas = definirCanal('github.contas', z.strictObject({}), EstadoDasContasDoGithub, {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
  naoSeAplica: { ...SEM_PROJETO, 'recurso-inexistente': 'sem contas é lista vazia' },
});

/** `trocar` muda a conta ativa do `gh`; `sair` tira a conta do `gh`; `conectar` abre o login pelo navegador. */
export const githubAgir = definirCanal(
  'github.agir',
  z.union([
    z.strictObject({ acao: z.literal('trocar'), login: LoginDoGithub }),
    z.strictObject({ acao: z.literal('sair'), login: LoginDoGithub }),
    z.strictObject({ acao: z.literal('conectar') }),
    z.strictObject({ acao: z.literal('cancelar') }),
  ]),
  z.null(),
  { casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'], naoSeAplica: { ...SEM_PROJETO, 'recurso-inexistente': 'quem confere a conta é o gh; o resultado aparece em github.contas' } },
);

/** A conta do GitHub de um projeto (`null` tira a escolha). Ao ativar o projeto, o Mimic troca a conta ativa do `gh` por ela. */
export const githubContaDoProjeto = definirCanal('github.contaDoProjeto', z.strictObject({ projetoId: z.string().min(1).max(128), login: LoginDoGithub.nullable() }), z.null(), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente'],
  naoSeAplica: { 'fora-do-projeto': 'não recebe caminho', 'recurso-inexistente': 'a conta é conferida pelo gh ao trocar' },
});

export const CANAIS_DO_GITHUB = [githubContas, githubAgir, githubContaDoProjeto] as const;
