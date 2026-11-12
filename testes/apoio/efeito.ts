// Decisão do rastreador sobre cada mudança do DOM observada depois de acionar um controle: conta ou não como efeito. Pura (sem
// DOM nem Playwright): a página resume cada MutationRecord e o rastreador decide aqui, para o teste meta poder conferir sem janela.

export interface MudancaResumida {
  tipo: 'childList' | 'attributes' | 'characterData';
  /** O alvo está dentro do terminal (`.xterm`): cursor e saída mudam sozinhos. */
  noTerminal: boolean;
  /** O alvo está dentro de uma região viva (`aria-live` ou papel status, alert, log, timer, marquee, progressbar). */
  emRegiaoViva: boolean;
  /** O alvo já mudava sozinho na linha de base ociosa medida antes de acionar. */
  naLinhaDeBase: boolean;
  /** Em childList: algum nó acrescentado tem texto visível. */
  acrescentouTexto: boolean;
}

/**
 * Conta como efeito: fora de região viva, toda mudança que não seja do terminal nem de alvo da linha de base. Dentro de região
 * viva (onde a casca põe avisos de role=status/alert), só a chegada de conteúdo novo: nó com texto acrescentado ou texto
 * alterado, em alvo que não pulsava na linha de base; remoção e atributo não contam.
 */
export function contaComoEfeito(mudanca: MudancaResumida): boolean {
  if (mudanca.noTerminal || mudanca.naLinhaDeBase) return false;
  if (!mudanca.emRegiaoViva) return true;
  if (mudanca.tipo === 'characterData') return true;
  return mudanca.tipo === 'childList' && mudanca.acrescentouTexto;
}
