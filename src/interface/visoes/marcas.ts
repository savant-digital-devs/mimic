// As marcas do seletor de visão (R-06.14, D-087): o que acontece em cada lado da área principal do projeto ativo, para a
// pessoa ver mesmo com o lado escondido. Puro: recebe as abas dos dois armazéns e devolve o que cada segmento mostra.
import {
  MARCA_DE_ALERTA_NO_EDITOR,
  MARCA_DE_ALERTA_NO_TERMINAL,
  MARCA_DE_EXECUCAO_NO_SELETOR,
  MARCA_DE_NAO_SALVO_NO_SELETOR,
  terminalEncerradoComCodigo,
  TERMINAL_COM_FALHA_AO_INICIAR,
  TERMINAL_ENCERRADO,
  TERMINAL_ENCERRANDO,
  TERMINAL_INICIANDO,
  TERMINAL_VIVO,
  ABA_EM_EXECUCAO,
} from '../../compartilhado/textos';
import type { AbaDeTerminal } from '../../compartilhado/terminais/aba';
import type { AbaDoEditor } from '../editor/estado-do-editor';

/** A forma de cada marca (R-06.2): não salvo é ponto, em execução é triângulo, alerta é exclamação. */
export type FormaDaMarca = 'ponto' | 'triangulo' | 'exclamacao';

export interface MarcaDoSeletor {
  forma: FormaDaMarca;
  /** O texto alternativo: entra no nome falado do segmento e na dica dele. */
  texto: string;
}

export interface MarcasDoSeletor {
  editor: MarcaDoSeletor[];
  terminal: MarcaDoSeletor[];
}

/**
 * Editor: o ponto com alguma aba suja e a exclamação com alguma aba em conflito, apagada no disco ou com falha ao salvar.
 * Terminal: o triângulo com algum terminal em execução e a exclamação com algum que encerrou sozinho ou não iniciou (a aba
 * fechada pela pessoa some da lista, então "encerrado" aqui é sempre o que terminou por conta própria ou pela queda).
 */
export function marcasDoSeletor(
  abasDoEditor: ReadonlyArray<Pick<AbaDoEditor, 'suja' | 'conflito' | 'apagada' | 'falha'>>,
  terminais: ReadonlyArray<Pick<AbaDeTerminal, 'estado' | 'emExecucao'>>,
): MarcasDoSeletor {
  const editor: MarcaDoSeletor[] = [];
  if (abasDoEditor.some((a) => a.suja)) editor.push({ forma: 'ponto', texto: MARCA_DE_NAO_SALVO_NO_SELETOR });
  if (abasDoEditor.some((a) => a.conflito || a.apagada || a.falha !== null)) editor.push({ forma: 'exclamacao', texto: MARCA_DE_ALERTA_NO_EDITOR });
  const terminal: MarcaDoSeletor[] = [];
  if (terminais.some((t) => t.emExecucao && t.estado === 'vivo')) terminal.push({ forma: 'triangulo', texto: MARCA_DE_EXECUCAO_NO_SELETOR });
  if (terminais.some((t) => t.estado === 'encerrado' || t.estado === 'falha-ao-iniciar')) terminal.push({ forma: 'exclamacao', texto: MARCA_DE_ALERTA_NO_TERMINAL });
  return { editor, terminal };
}

/** O estado do terminal como a barra de status o escreve (R-03.13), com as palavras do vocabulário da spec. */
export function estadoDoTerminalEmTexto(aba: Pick<AbaDeTerminal, 'estado' | 'emExecucao' | 'codigoSaida'>): string {
  switch (aba.estado) {
    case 'iniciando':
      return TERMINAL_INICIANDO;
    case 'vivo':
      return aba.emExecucao ? ABA_EM_EXECUCAO : TERMINAL_VIVO;
    case 'encerrando':
      return TERMINAL_ENCERRANDO;
    case 'encerrado':
      return aba.codigoSaida === null ? TERMINAL_ENCERRADO : terminalEncerradoComCodigo(aba.codigoSaida);
    case 'falha-ao-iniciar':
      return TERMINAL_COM_FALHA_AO_INICIAR;
  }
}
