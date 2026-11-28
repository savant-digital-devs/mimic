// R-06.9 (D-135, item 4): a tela que sai da janela com o elemento focado (o workspace vazio, a tela inicial) deixa o foco no
// corpo da página. Ela marca isso ao sair, e a área principal que entra no lugar dela leva o foco ao projeto ativo. A marca vale
// só para a troca de agora (um segundo), e é consumida uma vez.

const VALIDADE_MS = 1_000;
let marcadoEm: number | null = null;

/** Chamado por quem sai da tela (na limpeza do `useLayoutEffect`, antes de o elemento sair): marca se o foco estava nele. */
export function marcarSeOFocoSai(elemento: Element | null): void {
  const ativo = typeof document === 'undefined' ? null : document.activeElement;
  if (elemento !== null && ativo !== null && elemento.contains(ativo)) marcadoEm = performance.now();
}

/** `true` se o foco acabou de sair da tela com quem saiu; consome a marca. */
export function consumirFocoQueSaiu(): boolean {
  const valida = marcadoEm !== null && performance.now() - marcadoEm <= VALIDADE_MS;
  marcadoEm = null;
  return valida;
}
