// Canais e eventos do terminal (F-05; fatia 05). Entram no contrato por `canais.ts`. Só o principal e o preload importam
// este módulo (D-139: zod fora do bundle da interface); a interface usa os tipos de `terminais/aba.ts`, que os esquemas
// daqui conferem (`satisfies`). Criar terminal recebe só o projeto (R-05.15): shell, argumentos, pasta e ambiente são do
// principal; fechar e reiniciar recebem só o id do terminal. A saída e a digitação não passam por aqui: vão pela porta
// direta com o processo de terminais (`terminais.pedirPorta`, D-045).
import { z } from 'zod';
import { definirCanal, definirEvento } from './definir';
import { ESTADOS_DA_ABA, FAIXAS_DA_ABA, LIMITE_DE_TERMINAIS_POR_PROJETO, type AbaDeTerminal, type TerminaisDoProjeto } from './terminais/aba';

const identificador = z.string().min(1).max(128);

/** A aba de um terminal: nunca leva caminho, comando, ambiente nem PID. O motivo é texto fixo da lista da spec. */
export const EsquemaAbaDeTerminal = z.strictObject({
  id: identificador,
  numero: z.number().int().min(1).max(100_000),
  estado: z.enum(ESTADOS_DA_ABA),
  emExecucao: z.boolean(),
  codigoSaida: z.number().int().nullable(),
  porQueda: z.boolean(),
  motivo: z.string().min(1).max(128).nullable(),
  faixa: z.enum(FAIXAS_DA_ABA).nullable(),
  ativa: z.boolean(),
  naoVoltaram: z.number().int().min(0).max(100_000),
  perfilAnterior: z.boolean(),
}) satisfies z.ZodType<AbaDeTerminal>;

const ListaDeAbas = z.array(EsquemaAbaDeTerminal).max(LIMITE_DE_TERMINAIS_POR_PROJETO);

export const EsquemaTerminaisDoProjeto = z.strictObject({ projetoId: identificador, terminais: ListaDeAbas }) satisfies z.ZodType<TerminaisDoProjeto>;

const SEM_ARQUIVO = 'não recebe caminho: a pasta do terminal é a do projeto, resolvida no principal';

/** As abas de terminal do projeto, na ordem da barra de abas. */
export const terminaisListar = definirCanal('terminais.listar', z.strictObject({ projetoId: identificador }), ListaDeAbas, {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente'],
  naoSeAplica: {
    'fora-do-projeto': SEM_ARQUIVO,
    'recurso-inexistente': 'lista, não busca um terminal pelo identificador',
  },
});

/**
 * Cria um terminal no projeto (R-05.1, R-05.15). Responde assim que a aba existe, ainda em `iniciando`: o início do shell
 * (ou a falha) chega por `terminais.mudou`.
 */
export const terminaisCriar = definirCanal('terminais.criar', z.strictObject({ projetoId: identificador }), z.strictObject({ terminalId: identificador }), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente'],
  naoSeAplica: {
    'fora-do-projeto': SEM_ARQUIVO,
    'recurso-inexistente': 'cria um terminal, não busca um existente',
  },
});

/** Fecha a aba: encerra o shell e a árvore de processos dele (R-05.10) e tira o terminal da lista do projeto. */
export const terminaisFechar = definirCanal('terminais.fechar', z.strictObject({ terminalId: identificador }), z.null(), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'recurso-inexistente'],
  naoSeAplica: {
    'projeto-inexistente': 'recebe só o terminal; o projeto é o dele',
    'fora-do-projeto': SEM_ARQUIVO,
  },
});

/**
 * "Reiniciar" e "Tentar de novo" (R-05.11 e "Erros"): abre um shell novo no lugar de um terminal encerrado ou que falhou,
 * na mesma posição e com o mesmo número. Devolve o id do terminal novo.
 */
export const terminaisReiniciar = definirCanal('terminais.reiniciar', z.strictObject({ terminalId: identificador }), z.strictObject({ terminalId: identificador }), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'recurso-inexistente'],
  naoSeAplica: {
    'projeto-inexistente': 'recebe só o terminal; o projeto é o dele',
    'fora-do-projeto': SEM_ARQUIVO,
  },
});

/**
 * A aba ativa do projeto mudou (F-19): o principal guarda o número dela em `terminais.json`. A interface manda só o terminal; o
 * projeto e o número são os que o principal conhece.
 */
export const terminaisAtivar = definirCanal('terminais.ativar', z.strictObject({ terminalId: identificador }), z.null(), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'recurso-inexistente'],
  naoSeAplica: {
    'projeto-inexistente': 'recebe só o terminal; o projeto é o dele',
    'fora-do-projeto': 'não toca arquivos da pasta do projeto',
  },
});

/**
 * "Retomar sessão do Claude" (R-19.6): abre o shell da aba de novo, no mesmo lugar e com o mesmo número, já com o comando que
 * retoma a sessão guardada. Só a aba que tem a faixa "Esta aba tinha uma sessão do Claude"; cada sessão retoma uma vez por
 * partida. Devolve o id do terminal novo.
 */
export const terminaisRetomar = definirCanal('terminais.retomar', z.strictObject({ terminalId: identificador }), z.strictObject({ terminalId: identificador }), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'recurso-inexistente'],
  naoSeAplica: {
    'projeto-inexistente': 'recebe só o terminal; o projeto é o dele',
    'fora-do-projeto': SEM_ARQUIVO,
  },
});

/** "Dispensar" (R-19.7): a faixa da aba some; a sessão do Claude guardada fica (só a retomada ou o fechamento a tiram). */
export const terminaisDispensarFaixa = definirCanal('terminais.dispensarFaixa', z.strictObject({ terminalId: identificador }), z.null(), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'recurso-inexistente'],
  naoSeAplica: {
    'projeto-inexistente': 'recebe só o terminal; o projeto é o dele',
    'fora-do-projeto': 'não toca arquivos da pasta do projeto',
  },
});

export const terminaisPedirPorta = definirCanal('terminais.pedirPorta', z.strictObject({ terminalId: identificador, pedidoId: identificador }), z.null(), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'recurso-inexistente'],
  naoSeAplica: {
    'projeto-inexistente': 'recebe só o terminal; o projeto é o dele',
    'fora-do-projeto': 'não toca arquivos',
  },
});

export const CANAIS_DE_TERMINAIS = [terminaisListar, terminaisCriar, terminaisFechar, terminaisReiniciar, terminaisAtivar, terminaisRetomar, terminaisDispensarFaixa, terminaisPedirPorta] as const;

/** As abas de terminal de um projeto mudaram (criação, estado, em execução, fechamento): a lista inteira, na ordem. */
export const terminaisMudou = definirEvento('terminais.mudou', EsquemaTerminaisDoProjeto);

/** O principal concedeu a porta de um terminal; o MessagePort chega junto, e o preload o entrega à página. */
export const terminaisPortaConcedida = definirEvento('terminais.portaConcedida', z.strictObject({ terminalId: identificador, pedidoId: identificador }), { comPorta: true });

export const EVENTOS_DE_TERMINAIS = [terminaisMudou, terminaisPortaConcedida] as const;
