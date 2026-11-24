// Canal e evento da branch na barra de status (F-10; fatia 04). Entram no contrato por `canais.ts`. Só o principal e o
// preload importam este módulo (D-139: zod fora do bundle da interface); a interface usa os tipos de `git/estado.ts`, que os
// esquemas daqui conferem (`satisfies`). A interface só manda o id do projeto: nunca caminho, nunca argumento do git (D-050,
// D-051).
import { z } from 'zod';
import { definirCanal, definirEvento } from './definir';
import {
  LIMITE_DE_COMMITS,
  LIMITE_DO_NOME_DE_BRANCH,
  MOTIVOS_DO_GIT_INDISPONIVEL,
  TAMANHO_DO_HASH_CURTO,
  type EstadoDoGit,
  type MudancaDoGit,
} from './git/estado';
import { ESTADOS_DA_ALTERACAO, LIMITE_DE_ALTERACOES, LIMITE_DE_BRANCHES, LIMITE_DO_CAMINHO, type DetalhesDoGit } from './git/detalhes';

const identificador = z.string().min(1).max(128);
const nome = z.string().min(1).max(LIMITE_DO_NOME_DE_BRANCH);
const contagem = z.number().int().min(0).max(LIMITE_DE_COMMITS);
// O git alonga o hash curto quando 7 dígitos são ambíguos; 64 cobre o SHA-256 inteiro.
const hash = z.string().regex(/^[0-9a-f]+$/).min(TAMANHO_DO_HASH_CURTO).max(64);

// `union` (não `discriminatedUnion`): o inventário descreve `anyOf`, como na árvore.
export const EsquemaEstadoDoGit = z.union([
  z.strictObject({ tipo: z.literal('branch'), nome, aEnviar: contagem, aPuxar: contagem }),
  z.strictObject({ tipo: z.literal('so-local'), nome }),
  z.strictObject({ tipo: z.literal('remoto-apagado'), nome }),
  z.strictObject({ tipo: z.literal('head-destacado'), hash }),
  z.strictObject({ tipo: z.literal('sem-commits'), nome }),
  z.strictObject({ tipo: z.literal('rebase'), nome }),
  z.strictObject({ tipo: z.literal('merge'), nome }),
  z.strictObject({ tipo: z.literal('sem-git') }),
  z.strictObject({ tipo: z.literal('git-nao-encontrado') }),
  z.strictObject({ tipo: z.literal('indisponivel'), motivo: z.enum(MOTIVOS_DO_GIT_INDISPONIVEL) }),
]) satisfies z.ZodType<EstadoDoGit>;

export const EsquemaMudancaDoGit = z.strictObject({ projetoId: identificador, estado: EsquemaEstadoDoGit.nullable() }) satisfies z.ZodType<MudancaDoGit>;

/** O último estado git lido do projeto; `estado` nulo enquanto não houve a primeira leitura (R-10.2: nada aparece antes dela). */
export const gitEstado = definirCanal('git.estado', z.strictObject({ projetoId: identificador }), z.strictObject({ estado: EsquemaEstadoDoGit.nullable() }), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente'],
  naoSeAplica: {
    'fora-do-projeto': 'não recebe caminho',
    'recurso-inexistente': 'o único recurso é o projeto (caso projeto-inexistente)',
  },
});

const caminho = z.string().min(1).max(LIMITE_DO_CAMINHO);

export const EsquemaDetalhesDoGit = z.strictObject({
  atual: nome.nullable(),
  locais: z.array(nome).max(LIMITE_DE_BRANCHES),
  remotas: z.array(nome).max(LIMITE_DE_BRANCHES),
  alteracoes: z.array(z.strictObject({ caminho, estado: z.enum(ESTADOS_DA_ALTERACAO), preparado: z.boolean() })).max(LIMITE_DE_ALTERACOES),
  alem: z.number().int().min(0),
}) satisfies z.ZodType<DetalhesDoGit>;

/**
 * D-258: as branches e os arquivos alterados do projeto, para o menu da branch na barra de status. Só leitura; `detalhes`
 * nulo quando não há git ou repositório. Puxar, enviar e trocar de branch não passam por aqui: rodam num terminal do projeto.
 */
export const gitDetalhes = definirCanal('git.detalhes', z.strictObject({ projetoId: identificador }), z.strictObject({ detalhes: EsquemaDetalhesDoGit.nullable() }), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente'],
  naoSeAplica: {
    'fora-do-projeto': 'não recebe caminho',
    'recurso-inexistente': 'o único recurso é o projeto (caso projeto-inexistente)',
  },
});

export const CANAIS_DO_GIT = [gitEstado, gitDetalhes] as const;

/** O estado git de um projeto aberto mudou (R-10.3), ou deixou de ser lido (`estado` nulo). */
export const gitMudou = definirEvento('git.mudou', EsquemaMudancaDoGit);

export const EVENTOS_DO_GIT = [gitMudou] as const;
