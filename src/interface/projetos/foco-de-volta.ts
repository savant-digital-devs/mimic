// Para onde o foco volta ao fechar as configurações de um projeto (plano 03, tarefa 13; R-06.9, D-134). Puro: sem DOM.
//
// O ícone do projeto só vale se o projeto ainda está na barra publicada. Quando o projeto sai com o diálogo aberto, a limpeza
// do diálogo roda no mesmo commit, antes de o ícone ser tirado: o botão velho ainda está conectado, e o foco posto nele cairia
// no corpo logo depois. Nesse caso vale a reserva (ícone do ativo ou "Abrir projeto").

export function focoDeVolta<T>(projetoId: string, idsNaBarra: readonly string[], botaoDoProjeto: T | undefined, reserva: () => T | null): T | null {
  if (botaoDoProjeto !== undefined && idsNaBarra.includes(projetoId)) return botaoDoProjeto;
  return reserva();
}
