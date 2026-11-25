// D-278: canais da atualização automática. A interface só pergunta o estado e pede uma das três ações; a versão, o
// endereço e a pasta são do principal.
import { z } from 'zod';
import { definirCanal } from './definir';

export const FASES_DA_ATUALIZACAO = ['desligada', 'verificando', 'em-dia', 'disponivel', 'baixando', 'instalando', 'pronta', 'sem-gh', 'sem-login', 'sem-acesso', 'falhou'] as const;

export const EstadoDaAtualizacao = z.strictObject({
  fase: z.enum(FASES_DA_ATUALIZACAO),
  /** A versão deste Mimic ("0.17.0-alpha.2"), se ele saiu de um lançamento. */
  atual: z.string().max(60).nullable(),
  /** A versão oferecida, baixando ou pronta. */
  nova: z.string().max(60).nullable(),
  /** O tamanho do download, em bytes. */
  tamanho: z.number().int().nonnegative().nullable(),
  /** O motivo, na fase `falhou`. */
  mensagem: z.string().max(300).nullable(),
});
export type EstadoDaAtualizacao = z.infer<typeof EstadoDaAtualizacao>;

const SEM_PROJETO = {
  'projeto-inexistente': 'a atualização é do Mimic, não de um projeto',
  'fora-do-projeto': 'não recebe caminho',
  'recurso-inexistente': 'não recebe id de recurso',
} as const;

export const atualizacaoEstado = definirCanal('atualizacao.estado', z.strictObject({}), EstadoDaAtualizacao, {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
  naoSeAplica: SEM_PROJETO,
});

/** `verificar` procura agora; `baixar` baixa e instala a versão oferecida; `reiniciar` abre a versão pronta e fecha esta. */
export const atualizacaoAgir = definirCanal('atualizacao.agir', z.strictObject({ acao: z.enum(['verificar', 'baixar', 'reiniciar']) }), z.null(), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
  naoSeAplica: SEM_PROJETO,
});

export const CANAIS_DA_ATUALIZACAO = [atualizacaoEstado, atualizacaoAgir] as const;
