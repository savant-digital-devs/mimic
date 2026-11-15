// Canais do editor (fatia 06; F-03): abrir, salvar e soltar um arquivo do projeto, e ler e guardar as configurações do Mimic
// (por ora só o tamanho da fonte, R-03.4). Entram no contrato por `canais.ts`. Só o principal e o preload importam este módulo
// (D-139: zod fora do bundle da interface); a interface usa os tipos de `editor/contrato.ts`, que os esquemas daqui conferem
// (`satisfies`). A interface só manda `projetoId` + `pastaId` + relativo e o texto: nunca caminho absoluto (D-050), e nenhuma
// resposta leva caminho absoluto (o `relativo` e a `chave` que voltam são relativos à pasta do projeto).
import { z } from 'zod';
import { definirCanal } from './definir';
import {
  FONTE_MAXIMA,
  FONTE_MINIMA,
  LIMITE_DO_TEXTO_A_SALVAR,
  LIMITE_PARA_ABRIR_BYTES,
  type ArquivoAberto,
  type ArquivoSalvo,
  type ConfiguracoesDoMimic,
  type VersaoDoDisco,
} from './editor/contrato';

const identificador = z.string().min(1).max(128);
const relativo = z.string().max(4_096);
const ComArquivo = z.strictObject({ projetoId: identificador, pastaId: identificador, relativo });

const EsquemaFimDeLinha = z.enum(['LF', 'CRLF', 'CR']);

export const EsquemaVersaoDoDisco = z.strictObject({
  tamanho: z.number().int().min(0),
  modificadoEm: z.number().min(0),
  hash: z.string().regex(/^[0-9a-f]{64}$/),
}) satisfies z.ZodType<VersaoDoDisco>;

// Um arquivo de 50 MiB decodificado tem no máximo 50 MiB de unidades UTF-16 (cada unidade vem de pelo menos um byte).
const textoAberto = z.string().max(LIMITE_PARA_ABRIR_BYTES);

// `union` (não `discriminatedUnion`): o inventário descreve `anyOf`, como na árvore.
export const EsquemaArquivoAberto = z.union([
  z.strictObject({
    tipo: z.literal('texto'),
    relativo,
    chave: relativo,
    texto: textoAberto,
    codificacao: z.enum(['utf-8', 'nao-suportada']),
    bom: z.boolean(),
    fimDeLinha: EsquemaFimDeLinha,
    misto: z.boolean(),
    somenteLeitura: z.enum(['codificacao', 'grande', 'linha-longa']).nullable(),
    versao: EsquemaVersaoDoDisco,
  }),
  z.strictObject({ tipo: z.literal('nao-exibivel'), relativo, chave: relativo, motivo: z.literal('binario') }),
  z.strictObject({ tipo: z.literal('grande-demais'), relativo, chave: relativo }),
]) satisfies z.ZodType<ArquivoAberto>;

export const EsquemaArquivoSalvo = z.strictObject({
  versao: EsquemaVersaoDoDisco,
  bom: z.boolean(),
  fimDeLinha: EsquemaFimDeLinha,
  misto: z.boolean(),
}) satisfies z.ZodType<ArquivoSalvo>;

const tamanhoDaFonte = z.number().int().min(FONTE_MINIMA).max(FONTE_MAXIMA);
export const EsquemaConfiguracoesDoMimic = z.strictObject({ tamanhoDaFonte }) satisfies z.ZodType<ConfiguracoesDoMimic>;

const OS_SEIS = ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente', 'fora-do-projeto', 'recurso-inexistente'] as const;
const SEM_PROJETO_NEM_ARQUIVO = {
  'projeto-inexistente': 'não recebe projeto',
  'fora-do-projeto': 'não toca arquivos do projeto',
  'recurso-inexistente': 'não recebe identificador de recurso',
} as const;

/** O texto pode levar até 3 bytes por unidade UTF-16; a folga cobre os demais campos da mensagem. */
const LIMITE_DA_MENSAGEM_DE_SALVAR = LIMITE_DO_TEXTO_A_SALVAR * 3 + 65_536;

/**
 * Abre um arquivo do projeto para edição (R-03.5): confere o tamanho, decide codificação, binário e linha longa, e devolve o
 * texto com os atributos e a base do disco. Falha de leitura, link para fora e arquivo inexistente voltam como erro (a
 * interface mostra "Não foi possível abrir <arquivo>: <motivo>", sem aba).
 */
export const editorAbrir = definirCanal('editor.abrir', ComArquivo, EsquemaArquivoAberto, { casos: [...OS_SEIS] });

/**
 * Grava o texto da aba (R-03.6, D-048): confere o disco contra a `base`, preserva BOM e o fim de cada linha e substitui o
 * arquivo de forma atômica. Disco diferente da base → `CONFLITO_DISCO`, sem gravar. Falha → o código do motivo.
 */
export const editorSalvar = definirCanal(
  'editor.salvar',
  z.strictObject({ projetoId: identificador, pastaId: identificador, relativo, texto: z.string().max(LIMITE_DO_TEXTO_A_SALVAR), base: EsquemaVersaoDoDisco }),
  EsquemaArquivoSalvo,
  { limiteBytes: LIMITE_DA_MENSAGEM_DE_SALVAR, casos: [...OS_SEIS] },
);

/** A aba fechou: o principal deixa de acompanhar o arquivo. Arquivo que não estava aberto (ou já não existe) não é erro. */
export const editorFechar = definirCanal('editor.fechar', ComArquivo, z.null(), {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido', 'projeto-inexistente'],
  naoSeAplica: {
    'fora-do-projeto': 'não toca o disco: só tira o arquivo da lista de abertos',
    'recurso-inexistente': 'soltar o que não está aberto responde nulo, como dispensar um aviso que já saiu',
  },
});

/** As configurações do Mimic que a interface usa (R-03.4: tamanho da fonte do editor e do terminal). */
export const configuracoesLer = definirCanal('configuracoes.ler', z.strictObject({}), EsquemaConfiguracoesDoMimic, {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
  naoSeAplica: SEM_PROJETO_NEM_ARQUIVO,
});

/** Guarda só os campos enviados e responde com as configurações em vigor. Fora da faixa é entrada inválida. */
export const configuracoesGuardar = definirCanal('configuracoes.guardar', z.strictObject({ tamanhoDaFonte: tamanhoDaFonte.optional() }), EsquemaConfiguracoesDoMimic, {
  casos: ['sucesso', 'entrada-invalida', 'campo-desconhecido'],
  naoSeAplica: SEM_PROJETO_NEM_ARQUIVO,
});

export const CANAIS_DO_EDITOR = [editorAbrir, editorSalvar, editorFechar, configuracoesLer, configuracoesGuardar] as const;
