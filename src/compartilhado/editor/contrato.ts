// Contrato puro do editor (fatia 06; F-03): só tipos e constantes, sem Node, sem DOM e sem zod, porque a interface importa
// daqui (D-139). Os esquemas dos canais ficam em `compartilhado/canais-editor.ts`, que confere estes tipos (`satisfies`).
//
// A interface nunca manda nem recebe caminho absoluto (D-050): pede por `projetoId` + `pastaId` + relativo. O relativo que
// volta de `editor.abrir` é o do arquivo REAL (links e junções já seguidos, com a caixa gravada em disco) e é o que a aba usa
// dali em diante, inclusive para salvar e fechar.

import type { TipoDeIcone } from '../icones/tipos-de-arquivo';

const MIB = 1_048_576;

/** R-03.5: acima disto o arquivo não abre ("Arquivo grande demais para abrir"). */
export const LIMITE_PARA_ABRIR_BYTES = 50 * MIB;
/** R-03.5 e D-015: acima disto o arquivo abre somente leitura ("Arquivo grande: aberto somente para leitura"). */
export const LIMITE_PARA_EDITAR_BYTES = 5 * MIB;
/** R-03.5: uma linha acima disto (em bytes, sem a quebra) abre o arquivo somente leitura. */
export const LIMITE_DA_LINHA_BYTES = MIB;
/** R-03.5: byte nulo nos primeiros 8 KB faz o arquivo ser tratado como binário. */
export const BYTES_DA_DETECCAO_DE_BINARIO = 8_192;
/**
 * Maior texto que `editor.salvar` aceita, em unidades UTF-16 (D-172): o arquivo abre editável até 5 MiB e pode crescer na
 * aba; acima deste teto a gravação é recusada como entrada inválida.
 */
export const LIMITE_DO_TEXTO_A_SALVAR = 16 * MIB;

/** R-03.4: tamanho da fonte do editor e do terminal. */
export const FONTE_MINIMA = 10;
export const FONTE_MAXIMA = 24;
export const FONTE_PADRAO = 13;

/** Uma quebra de linha do arquivo. `CR` sozinho (Mac antigo) também é quebra, como no CodeMirror (D-171). */
export type FimDeLinha = 'LF' | 'CRLF' | 'CR';

/**
 * Por que a aba é somente leitura (R-03.5), na ordem de decisão da spec: marca de UTF-16 ou UTF-32 e byte inválido em UTF-8
 * (`codificacao`), mais de 5 MiB em disco (`grande`), linha única acima de 1 MiB (`linha-longa`). Só o primeiro que vale.
 */
export type MotivoDeSomenteLeitura = 'codificacao' | 'grande' | 'linha-longa';

/**
 * A base do disco de uma aba (D-048): tamanho, data de modificação e hash SHA-256 (hexadecimal) do último conteúdo lido ou
 * gravado. A interface guarda o que recebeu e devolve em `editor.salvar`; quem decide o conflito é o hash.
 */
export interface VersaoDoDisco {
  tamanho: number;
  modificadoEm: number;
  hash: string;
}

/** Atributos do texto que a barra de status mostra (R-03.13) e que a gravação preserva (R-03.6). */
export interface AtributosDoTexto {
  /** O arquivo começa com a marca de UTF-8 (BOM); ela não faz parte do `texto`. */
  bom: boolean;
  /** Fim de linha dominante: o mais frequente; no empate, o da primeira quebra; sem quebra, `LF`. */
  fimDeLinha: FimDeLinha;
  /** Há mais de um tipo de quebra no arquivo (a barra de status mostra "misto"). */
  misto: boolean;
}

/** Arquivo aberto como texto, editável ou somente leitura. */
export interface TextoAberto extends AtributosDoTexto {
  tipo: 'texto';
  /** Relativo do arquivo real, com `\` e a caixa do disco. */
  relativo: string;
  /** Identidade do arquivo real dentro do projeto (o relativo real sem diferença de caixa): a mesma chave é a mesma aba (R-03.1). */
  chave: string;
  /** O conteúdo sem o BOM e com toda quebra de linha trocada por `\n` (D-171). */
  texto: string;
  /** `nao-suportada`: o texto foi decodificado só para leitura e pode ter o caractere de substituição (U+FFFD). */
  codificacao: 'utf-8' | 'nao-suportada';
  somenteLeitura: MotivoDeSomenteLeitura | null;
  versao: VersaoDoDisco;
}

/** Arquivo binário (byte nulo nos primeiros 8 KB): a aba existe, sem conteúdo ("Arquivo binário: não é possível exibir"). */
export interface ArquivoNaoExibivel {
  tipo: 'nao-exibivel';
  relativo: string;
  chave: string;
  motivo: 'binario';
}

/** Acima de 50 MiB: não abre aba; a interface mostra o aviso com "Mostrar no Explorer". */
export interface ArquivoGrandeDemais {
  tipo: 'grande-demais';
  relativo: string;
  chave: string;
}

export type ArquivoAberto = TextoAberto | ArquivoNaoExibivel | ArquivoGrandeDemais;

/** O que `editor.salvar` devolve quando grava: a nova base da aba e os atributos do que ficou em disco. */
export interface ArquivoSalvo extends AtributosDoTexto {
  versao: VersaoDoDisco;
}

/**
 * Como `editor.salvar` trata o disco (fatia 07): `conferir` (o padrão) só grava se o disco ainda é a base da aba;
 * `sobrescrever` grava por cima do que estiver lá (a pessoa confirmou no diálogo do conflito, R-03.8); `recriar` cria o
 * arquivo que foi apagado, com as pastas-mãe que faltarem (a pessoa confirmou, R-03.9). Se o arquivo voltou, `recriar` confere.
 */
export type ModoDeSalvar = 'conferir' | 'sobrescrever' | 'recriar';

/** O que o arquivo recriado leva da aba (o disco não tem mais de onde tirar): a marca de UTF-8 e a quebra de linha. */
export interface AtributosParaRecriar {
  bom: boolean;
  fimDeLinha: FimDeLinha;
}

/**
 * O que o principal viu no disco de um arquivo aberto em aba (R-03.8, R-03.9): `alterado` (o conteúdo não é mais o que o
 * Mimic leu ou gravou), `apagado` (sumiu, renomeado ou movido, depois dos 300 ms) e `presente` (voltou com o conteúdo conhecido).
 */
export type EstadoNoDisco = 'alterado' | 'apagado' | 'presente';

export interface MudancaNoDisco {
  projetoId: string;
  pastaId: string;
  /** A identidade do arquivo no projeto, a mesma da aba. */
  chave: string;
  estado: EstadoNoDisco;
}

/** As duas famílias de ícones por tipo de arquivo (D-062). */
export type FamiliaDeIcones = 'symbols' | 'material';
/** R-09.1: a família de todo tipo que a pessoa não trocou. */
export const FAMILIA_PADRAO: FamiliaDeIcones = 'symbols';
/** Só o que difere do padrão (R-09.4): tipo → família escolhida. */
export type IconesEscolhidos = Partial<Record<TipoDeIcone, FamiliaDeIcones>>;

/** R-08.1: a aba suja é gravada entre 1 e 2 segundos depois da última tecla. */
export const ATRASO_DO_SALVAMENTO_AUTOMATICO_MS = 1_500;
/** R-03.9: a exclusão só é declarada depois deste tempo (outros programas gravam apagando e recriando). */
export const ATRASO_DA_EXCLUSAO_MS = 300;

/** Configurações do Mimic que a interface lê e grava (R-08.5). */
export interface ConfiguracoesDoMimic {
  tamanhoDaFonte: number;
  /** D-020: ligado por padrão. */
  salvamentoAutomatico: boolean;
  /** R-19.8: "Continuar de onde parei", ligado por padrão. */
  continuar: boolean;
  icones: IconesEscolhidos;
}

/** O tamanho de fonte válido mais próximo (inteiro entre `FONTE_MINIMA` e `FONTE_MAXIMA`); o que não é número vira o padrão. */
export function tamanhoDeFonteValido(valor: number): number {
  if (!Number.isFinite(valor)) return FONTE_PADRAO;
  return Math.min(FONTE_MAXIMA, Math.max(FONTE_MINIMA, Math.round(valor)));
}

// --- Recuperação de texto não salvo (F-13; fatia 08) ---

/** R-13.1: de quanto em quanto tempo o texto de cada aba suja é copiado para a pasta de dados do Mimic. */
export const INTERVALO_DA_COPIA_DE_RECUPERACAO_MS = 5_000;
/** Quantas cópias a pasta de dados guarda de uma vez: acima disto, cópia de arquivo novo é recusada (D-188). */
export const LIMITE_DE_COPIAS_DE_RECUPERACAO = 500;

/**
 * A cópia do texto não salvo de uma aba (R-13.1): o projeto, o caminho (relativo ao projeto, nunca absoluto) e a base do
 * disco que a aba tinha. Só o texto de aba de arquivo entra: nada de terminal, de campo de busca nem de configurações.
 */
export interface CopiaDeRecuperacao {
  projetoId: string;
  pastaId: string;
  relativo: string;
  /** A identidade do arquivo no projeto, a mesma da aba: um arquivo tem uma cópia só. */
  chave: string;
  texto: string;
  base: VersaoDoDisco;
}

/** Uma cópia na lista do diálogo "Há texto não salvo de N arquivos" (R-13.2): sem o texto. */
export interface ResumoDaCopia {
  projetoId: string;
  pastaId: string;
  relativo: string;
  chave: string;
}

// --- Fechamento (F-14; fatia 08) ---

/**
 * R-14.5 e D-140: quanto o fechamento espera, em silêncio, as gravações em andamento antes de perguntar. Estourou, as abas
 * que ainda não foram gravadas entram no diálogo como pendência.
 */
export const LIMITE_DA_ESPERA_AO_FECHAR_MS = 5_000;
