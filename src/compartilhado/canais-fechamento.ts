// Canais e eventos da recuperação de texto não salvo (F-13) e do fechamento (F-14), da fatia 08. Entram no contrato por
// `canais.ts`. Só o principal e o preload importam este módulo (D-139: zod fora do bundle da interface); a interface usa os
// tipos de `editor/contrato.ts`, que os esquemas daqui conferem (`satisfies`). Nenhum caminho absoluto vai nem volta: a cópia
// é pedida por `projetoId` + `chave` (a identidade do arquivo no projeto), e onde ela fica na pasta de dados é assunto do
// principal. O texto da cópia nunca vai ao log.
import { z } from 'zod';
import { EsquemaVersaoDoDisco } from './canais-editor';
import { definirCanal, definirEvento } from './definir';
import { LIMITE_DE_COPIAS_DE_RECUPERACAO, LIMITE_DO_TEXTO_A_SALVAR, type CopiaDeRecuperacao, type ResumoDaCopia } from './editor/contrato';

const identificador = z.string().min(1).max(128);
const relativo = z.string().max(4_096);
const SemEntrada = z.strictObject({});

export const EsquemaCopiaDeRecuperacao = z.strictObject({
  projetoId: identificador,
  pastaId: identificador,
  relativo,
  chave: relativo,
  // O mesmo teto de `editor.salvar`: texto que não poderia ser gravado também não é copiado.
  texto: z.string().max(LIMITE_DO_TEXTO_A_SALVAR),
  base: EsquemaVersaoDoDisco,
}) satisfies z.ZodType<CopiaDeRecuperacao>;

export const EsquemaResumoDaCopia = z.strictObject({ projetoId: identificador, pastaId: identificador, relativo, chave: relativo }) satisfies z.ZodType<ResumoDaCopia>;

const DaCopia = z.strictObject({ projetoId: identificador, chave: relativo });

/** O texto pode levar até 3 bytes por unidade UTF-16; a folga cobre os demais campos da mensagem. */
const LIMITE_DA_MENSAGEM_DE_GUARDAR = LIMITE_DO_TEXTO_A_SALVAR * 3 + 65_536;

const NAO_TOCA_O_PROJETO = 'não toca arquivos do projeto: a cópia fica na pasta de dados do Mimic';

/**
 * As cópias que estão na pasta de dados, dos projetos que estão na barra (R-13.2). Chamado uma vez por carga da interface,
 * antes de qualquer aba existir: o que ele devolve é texto que ficou de uma sessão que não terminou normalmente (ou de antes
 * de recarregar a interface), e fica guardado até a pessoa decidir, arquivo por arquivo.
 */
export const recuperacaoListar = definirCanal('recuperacao.listar', SemEntrada, z.strictObject({ copias: z.array(EsquemaResumoDaCopia).max(LIMITE_DE_COPIAS_DE_RECUPERACAO) }), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
  naoSeAplica: {
    'projeto-inexistente': 'não recebe projeto: lista as cópias de todos os que estão na barra',
    'fora-do-projeto': NAO_TOCA_O_PROJETO,
    'recurso-inexistente': 'lista, não busca uma cópia',
  },
});

/** A cópia inteira, com o texto, para "Recuperar" (R-13.2). */
export const recuperacaoLer = definirCanal('recuperacao.ler', DaCopia, EsquemaCopiaDeRecuperacao, {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente', 'recurso-inexistente'],
  naoSeAplica: { 'fora-do-projeto': NAO_TOCA_O_PROJETO },
});

/** Guarda (ou troca) a cópia do texto de uma aba suja (R-13.1). Gravação atômica na pasta de dados; uma por arquivo. */
export const recuperacaoGuardar = definirCanal('recuperacao.guardar', EsquemaCopiaDeRecuperacao, z.null(), {
  limiteBytes: LIMITE_DA_MENSAGEM_DE_GUARDAR,
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente'],
  naoSeAplica: {
    'fora-do-projeto': `${NAO_TOCA_O_PROJETO}; o relativo só é conferido como texto`,
    'recurso-inexistente': 'cria a cópia que não existe',
  },
});

/** A aba foi salva, fechada ou descartada, ou a pessoa escolheu "Descartar" (R-13.1, R-13.2): a cópia some. Sem cópia, não é erro. */
export const recuperacaoDescartar = definirCanal('recuperacao.descartar', DaCopia, z.null(), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
  naoSeAplica: {
    'projeto-inexistente': 'apagar a cópia de um projeto que já saiu da barra é o que se quer: responde nulo',
    'fora-do-projeto': NAO_TOCA_O_PROJETO,
    'recurso-inexistente': 'descartar o que não existe responde nulo, como dispensar um aviso que já saiu',
  },
});

const SEM_PROJETO_NEM_ARQUIVO = {
  'projeto-inexistente': 'não recebe projeto',
  'fora-do-projeto': 'não toca arquivos',
  'recurso-inexistente': 'não recebe identificador de recurso',
} as const;
const SO_OS_TRES = { casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'] as ('sucesso' | 'entrada-invalida' | 'campo-desconhecido')[], naoSeAplica: SEM_PROJETO_NEM_ARQUIVO };

/**
 * A interface recebeu `fechamento.pedido` e está cuidando dele (gravando, ou com o diálogo na tela). Sem esta resposta em
 * poucos segundos o principal fecha a janela mesmo assim: interface travada não segura o Mimic aberto (D-190).
 */
export const fechamentoRecebido = definirCanal('fechamento.recebido', SemEntrada, z.null(), SO_OS_TRES);

/** Nada mais pendente, ou a pessoa confirmou no diálogo (R-14.2): o principal apaga as cópias de recuperação e fecha. */
export const fechamentoConfirmar = definirCanal('fechamento.confirmar', SemEntrada, z.null(), SO_OS_TRES);

/** "Cancelar" no diálogo de fechamento: a janela continua aberta e tudo fica como estava (CA-14.1). */
export const fechamentoCancelar = definirCanal('fechamento.cancelar', SemEntrada, z.null(), SO_OS_TRES);

/** Erro inesperado da interface (R-06.11): só o nome da classe do erro vai ao log, nunca a mensagem (pode ter texto de arquivo). */
export const appErroNaInterface = definirCanal('app.erroNaInterface', z.strictObject({ nome: z.string().max(64) }), z.null(), SO_OS_TRES);

export const CANAIS_DO_FECHAMENTO = [recuperacaoListar, recuperacaoLer, recuperacaoGuardar, recuperacaoDescartar, fechamentoRecebido, fechamentoConfirmar, fechamentoCancelar, appErroNaInterface] as const;

/** A pessoa pediu para fechar a janela (R-14.4): a interface coleta as pendências e responde `confirmar` ou `cancelar`. */
export const fechamentoPedido = definirEvento('fechamento.pedido', SemEntrada);

/** A sessão do Windows está terminando (R-13.3): a interface grava já as cópias de recuperação, sem diálogo. */
export const fechamentoSessaoEncerrando = definirEvento('fechamento.sessaoEncerrando', SemEntrada);

export const EVENTOS_DO_FECHAMENTO = [fechamentoPedido, fechamentoSessaoEncerrando] as const;
