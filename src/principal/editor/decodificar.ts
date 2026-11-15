// Decisão de abertura de um arquivo (R-03.5) e a volta do texto a bytes na gravação (R-03.6). Puro: recebe os bytes já
// lidos, não toca o disco. A ordem das perguntas é a da spec e só a primeira que vale decide:
//   1. marca de UTF-16 ou UTF-32 → somente leitura, "Codificação não suportada";
//   2. byte nulo nos primeiros 8 KB → binário, não exibível;
//   3. byte inválido em UTF-8 → somente leitura, a mesma faixa de codificação;
//   4. mais de 5 MiB em disco → somente leitura, "Arquivo grande";
//   5. linha única acima de 1 MiB → somente leitura, "Arquivo com linha muito longa".
// O tamanho acima de 50 MiB é decidido antes, por quem lê (o arquivo nem chega a ser lido).
import {
  BYTES_DA_DETECCAO_DE_BINARIO,
  LIMITE_DA_LINHA_BYTES,
  LIMITE_PARA_EDITAR_BYTES,
  type AtributosDoTexto,
  type MotivoDeSomenteLeitura,
} from '../../compartilhado/editor/contrato';
import { normalizarQuebras, resumoDosFinsDoTexto } from './fins-de-linha';

export type BytesAnalisados =
  | { tipo: 'binario' }
  | ({ tipo: 'texto'; texto: string; codificacao: 'utf-8' | 'nao-suportada'; somenteLeitura: MotivoDeSomenteLeitura | null } & AtributosDoTexto);

type Marca = 'utf-8' | 'utf-16le' | 'utf-16be' | 'utf-32le' | 'utf-32be' | null;

const comeca = (bytes: Uint8Array, ...marca: number[]): boolean => marca.every((byte, i) => bytes[i] === byte);

/** A marca de ordem de bytes do começo do arquivo. UTF-32 LE vem antes de UTF-16 LE: a marca dele começa pela do outro. */
function marcaDe(bytes: Uint8Array): Marca {
  if (comeca(bytes, 0xef, 0xbb, 0xbf)) return 'utf-8';
  if (comeca(bytes, 0xff, 0xfe, 0x00, 0x00)) return 'utf-32le';
  if (comeca(bytes, 0x00, 0x00, 0xfe, 0xff)) return 'utf-32be';
  if (comeca(bytes, 0xff, 0xfe)) return 'utf-16le';
  if (comeca(bytes, 0xfe, 0xff)) return 'utf-16be';
  return null;
}

const SUBSTITUTO = 0xfffd;

/** UTF-32 não tem decodificador pronto: cada 4 bytes são um caractere; o que não é caractere válido vira U+FFFD. */
function decodificarUtf32(bytes: Uint8Array, pequenoPrimeiro: boolean): string {
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const partes: string[] = [];
  const LOTE = 8_192;
  let lote: number[] = [];
  const fim = bytes.byteLength - (bytes.byteLength % 4);
  for (let i = 0; i < fim; i += 4) {
    const ponto = vista.getUint32(i, pequenoPrimeiro);
    lote.push(ponto > 0x10ffff || (ponto >= 0xd800 && ponto <= 0xdfff) ? SUBSTITUTO : ponto);
    if (lote.length === LOTE) {
      partes.push(String.fromCodePoint(...lote));
      lote = [];
    }
  }
  if (fim !== bytes.byteLength) lote.push(SUBSTITUTO);
  if (lote.length > 0) partes.push(String.fromCodePoint(...lote));
  return partes.join('');
}

/** Texto só para leitura de um arquivo com marca de UTF-16 ou UTF-32 (sem a marca). */
function decodificarComMarca(bytes: Uint8Array, marca: Exclude<Marca, 'utf-8' | null>): string {
  if (marca === 'utf-32le' || marca === 'utf-32be') return decodificarUtf32(bytes.subarray(4), marca === 'utf-32le');
  const corpo = bytes.subarray(2);
  if (marca === 'utf-16le') return new TextDecoder('utf-16le').decode(corpo);
  // UTF-16 BE: troca os bytes de cada par numa cópia e decodifica como LE (o byte ímpar que sobrar fica de fora).
  const pares = Buffer.from(corpo.subarray(0, corpo.byteLength - (corpo.byteLength % 2)));
  pares.swap16();
  return new TextDecoder('utf-16le').decode(pares);
}

/** Há linha (sem contar a quebra) com mais de `limite` bytes? Em UTF-8 os bytes de `\n` e `\r` nunca fazem parte de outro caractere. */
export function temLinhaAcimaDe(bytes: Uint8Array, limite: number): boolean {
  if (bytes.byteLength <= limite) return false;
  let inicio = 0;
  for (let i = 0; i < bytes.byteLength; i += 1) {
    const byte = bytes[i];
    if (byte === 0x0a || byte === 0x0d) {
      if (i - inicio > limite) return true;
      inicio = i + 1;
    }
  }
  return bytes.byteLength - inicio > limite;
}

const texto = (decodificado: string, codificacao: 'utf-8' | 'nao-suportada', bom: boolean, somenteLeitura: MotivoDeSomenteLeitura | null): BytesAnalisados => ({
  tipo: 'texto',
  texto: normalizarQuebras(decodificado),
  codificacao,
  bom,
  ...resumoDosFinsDoTexto(decodificado),
  somenteLeitura,
});

/** Decide como o arquivo abre, na ordem de R-03.5. `bytes` é o arquivo inteiro (até 50 MiB). */
export function analisarBytes(bytes: Uint8Array): BytesAnalisados {
  const marca = marcaDe(bytes);
  if (marca !== null && marca !== 'utf-8') return texto(decodificarComMarca(bytes, marca), 'nao-suportada', false, 'codificacao');
  if (bytes.subarray(0, BYTES_DA_DETECCAO_DE_BINARIO).includes(0)) return { tipo: 'binario' };
  const bom = marca === 'utf-8';
  const corpo = bom ? bytes.subarray(3) : bytes;
  let decodificado: string;
  try {
    // `ignoreBOM: true` deixa qualquer U+FEFF no texto: a marca do começo já foi tirada acima e uma segunda é conteúdo.
    decodificado = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(corpo);
  } catch {
    // Byte inválido: mostra o que der, com U+FFFD no lugar do que não é UTF-8, só para leitura.
    return texto(new TextDecoder('utf-8', { ignoreBOM: true }).decode(corpo), 'nao-suportada', bom, 'codificacao');
  }
  if (bytes.byteLength > LIMITE_PARA_EDITAR_BYTES) return texto(decodificado, 'utf-8', bom, 'grande');
  if (temLinhaAcimaDe(corpo, LIMITE_DA_LINHA_BYTES)) return texto(decodificado, 'utf-8', bom, 'linha-longa');
  return texto(decodificado, 'utf-8', bom, null);
}

const MARCA_UTF8 = [0xef, 0xbb, 0xbf] as const;

/** O arquivo começa com a marca de UTF-8? */
export function temMarcaDeUtf8(bytes: Uint8Array): boolean {
  return comeca(bytes, ...MARCA_UTF8);
}

/**
 * Decodifica em UTF-8 estrito o que está em disco na hora de gravar (com as quebras como estão, sem normalizar). `null` se o
 * arquivo deixou de ser um texto UTF-8 editável: quem grava recusa em vez de adivinhar.
 */
export function decodificarParaGravar(bytes: Uint8Array): { texto: string; bom: boolean } | null {
  const marca = marcaDe(bytes);
  if (marca !== null && marca !== 'utf-8') return null;
  const bom = marca === 'utf-8';
  try {
    return { texto: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bom ? bytes.subarray(3) : bytes), bom };
  } catch {
    return null;
  }
}

/** O texto em bytes UTF-8, com a marca na frente quando o arquivo a tinha. */
export function codificarParaGravar(conteudo: string, bom: boolean): Uint8Array {
  const corpo = Buffer.from(conteudo, 'utf8');
  return bom ? Buffer.concat([Buffer.from(MARCA_UTF8), corpo]) : corpo;
}
