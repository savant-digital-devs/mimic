// Canais das personas e skills do Claude Code (D-271): `.claude/agents/<nome>.md` e `.claude/skills/<nome>/SKILL.md`, no
// projeto ou na pasta global do Claude. Entram no contrato por `canais.ts`. A interface manda o id do projeto (nunca a raiz),
// o tipo, o escopo e o nome; o principal monta o caminho. Gravar e apagar no projeto exigem pasta confiável.
import { z } from 'zod';
import { definirCanal } from './definir';

export const LIMITE_DO_TEXTO_DO_CLAUDE = 100_000;
/** D-287: a foto da persona, como `data:` de até ~400 KB, lida de `agents/avatares/<nome>.png|jpg|webp`. */
export const LIMITE_DO_AVATAR_DO_CLAUDE = 560_000;

const identificador = z.string().min(1).max(128);
const tipo = z.enum(['agente', 'skill']);
const escopo = z.enum(['global', 'projeto']);
const nome = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

const ArquivoDoClaude = z.strictObject({
  escopo,
  nome,
  texto: z.string().max(LIMITE_DO_TEXTO_DO_CLAUDE),
  avatar: z
    .string()
    .max(LIMITE_DO_AVATAR_DO_CLAUDE)
    .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/)
    .optional(),
});

/** Os arquivos de um tipo: os globais e, com `projetoId`, os do projeto. */
export const claudeListar = definirCanal(
  'claude.listar',
  z.strictObject({ projetoId: identificador.nullable(), tipo }),
  z.strictObject({ itens: z.array(ArquivoDoClaude) }),
  {
    casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente'],
    naoSeAplica: {
      'fora-do-projeto': 'não recebe caminho; .claude do projeto que aponta para fora é ignorada (teste de unidade)',
      'recurso-inexistente': 'pasta sem arquivos é lista vazia',
    },
  },
);

const Alvo = { projetoId: identificador.nullable(), tipo, escopo, nome };

/** Cria ou substitui o arquivo. No escopo do projeto, `projetoId` é obrigatório e a pasta tem de ser confiável. */
export const claudeGravar = definirCanal('claude.gravar', z.strictObject({ ...Alvo, texto: z.string().min(1).max(LIMITE_DO_TEXTO_DO_CLAUDE) }), z.null(), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente'],
  naoSeAplica: {
    'fora-do-projeto': 'o nome não é caminho; .claude que aponta para fora é recusada (teste de unidade)',
    'recurso-inexistente': 'gravar cria o arquivo',
  },
});

/** Apaga o arquivo (na skill, a pasta só some se ficar vazia). */
export const claudeApagar = definirCanal('claude.apagar', z.strictObject(Alvo), z.null(), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente', 'recurso-inexistente'],
  naoSeAplica: { 'fora-do-projeto': 'o nome não é caminho; .claude que aponta para fora é recusada (teste de unidade)' },
});

export const CANAIS_DO_CLAUDE = [claudeListar, claudeGravar, claudeApagar] as const;
