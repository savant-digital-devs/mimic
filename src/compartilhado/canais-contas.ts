// D-277: canais das contas de IA (Claude Code e Codex). Entram no contrato por `canais.ts`. A interface manda id da conta,
// provedor e apelido; nunca caminho, token nem comando. O principal monta a pasta de cada conta e roda o login do programa.
import { z } from 'zod';
import { Apelido, IdDaConta, IdDoProvedor, SituacaoDaConta } from './contas/contrato';
import { definirCanal } from './definir';

const SEM_PROJETO = {
  'projeto-inexistente': 'as contas são da pessoa, não de um projeto',
  'fora-do-projeto': 'não recebe caminho: a pasta de cada conta é montada pelo principal',
} as const;

/** As contas, com plano e limites. `forcar` lê os limites de novo mesmo com uma leitura recente. */
export const contasListar = definirCanal('contas.listar', z.strictObject({ forcar: z.boolean() }), z.strictObject({ contas: z.array(SituacaoDaConta) }), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
  naoSeAplica: { ...SEM_PROJETO, 'recurso-inexistente': 'sem contas é lista vazia' },
});

/** Cria uma conta nova numa pasta própria do Mimic e abre o login do programa no navegador. */
export const contasConectar = definirCanal('contas.conectar', z.strictObject({ provedor: IdDoProvedor, apelido: Apelido }), z.strictObject({ id: IdDaConta }), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
  naoSeAplica: { ...SEM_PROJETO, 'recurso-inexistente': 'conectar cria a conta' },
});

/** Muda uma conta: usar no Kaiser, renomear, entrar de novo ou remover. */
export const contasAlterar = definirCanal(
  'contas.alterar',
  // `union` (não `discriminatedUnion`): o inventário descreve `anyOf`, como na árvore e no editor.
  z.union([
    z.strictObject({ id: IdDaConta, acao: z.literal('ativar') }),
    z.strictObject({ id: IdDaConta, acao: z.literal('entrar') }),
    z.strictObject({ id: IdDaConta, acao: z.literal('remover') }),
    z.strictObject({ id: IdDaConta, acao: z.literal('renomear'), apelido: Apelido }),
  ]),
  z.null(),
  { casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'recurso-inexistente'], naoSeAplica: SEM_PROJETO },
);

export const CANAIS_DAS_CONTAS = [contasListar, contasConectar, contasAlterar] as const;
