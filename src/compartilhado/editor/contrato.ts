// Contrato puro do editor (fatia 06; F-03): só tipos e constantes, sem Node, sem DOM e sem zod, porque a interface importa
// daqui (D-139). Os esquemas dos canais ficam em `compartilhado/canais-editor.ts`, que confere estes tipos (`satisfies`).
//
// A interface nunca manda nem recebe caminho absoluto (D-050): pede por `projetoId` + `pastaId` + relativo. O relativo que
// volta de `editor.abrir` é o do arquivo REAL (links e junções já seguidos, com a caixa gravada em disco) e é o que a aba usa
// dali em diante, inclusive para salvar e fechar.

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

/** Configurações do Mimic que a interface lê e grava (por ora só a fonte; a fatia 07 acrescenta as demais de R-08.5). */
export interface ConfiguracoesDoMimic {
  tamanhoDaFonte: number;
}

/** O tamanho de fonte válido mais próximo (inteiro entre `FONTE_MINIMA` e `FONTE_MAXIMA`); o que não é número vira o padrão. */
export function tamanhoDeFonteValido(valor: number): number {
  if (!Number.isFinite(valor)) return FONTE_PADRAO;
  return Math.min(FONTE_MAXIMA, Math.max(FONTE_MINIMA, Math.round(valor)));
}
