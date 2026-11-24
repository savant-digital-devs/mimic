// O Kaiser, o agente principal do Mimic (D-259, D-264). As perguntas vão para a conversa no painel à direita, que roda o
// Claude Code da pessoa em segundo plano (sem terminal). Aqui ficam o pedido (o alvo da pergunta), as sugestões e o texto
// que o Kaiser recebe.

export interface PedidoAoKaiser {
  projetoId: string;
  /** Arquivo ou pasta do projeto (relativo, com `\`), quando a pergunta é sobre ele. */
  relativo?: string;
  /** Trecho selecionado no editor, com as linhas. */
  selecao?: { inicio: number; fim: number };
  /** Pergunta já escrita no campo (sugestão do Kaiser que a pessoa ainda pode editar). */
  pergunta?: string;
}

/** Atalhos de pergunta sugeridos pelo Kaiser, conforme o alvo. */
export function sugestoesDoKaiser(pedido: Partial<PedidoAoKaiser>, ehPasta: boolean): string[] {
  if (pedido.selecao) return ['Explique este trecho', 'Ache bugs neste trecho', 'Refatore este trecho', 'Escreva testes para este trecho'];
  if (!pedido.relativo) return ['Resuma este projeto', 'O que mudou desde o último commit?', 'Onde estão os pontos frágeis?', 'Rode os testes e me diga o que falhou'];
  if (ehPasta) return ['Explique esta pasta', 'Ache código morto aqui', 'Revise esta pasta', 'Documente esta pasta'];
  return ['Explique este arquivo', 'Ache bugs neste arquivo', 'Escreva testes para este arquivo', 'Refatore este arquivo', 'Revise como num code review'];
}

/** O alvo é uma pasta (sem extensão no último nome). */
export function ehPasta(relativo: string | undefined): boolean {
  return relativo !== undefined && !/\.[^\\/]+$/.test(relativo);
}

/** O texto da pergunta com o alvo, como o Kaiser recebe. */
export function perguntaCompleta(pergunta: string, pedido: PedidoAoKaiser): string {
  const alvo = pedido.relativo?.replace(/\\/g, '/');
  if (!alvo) return pergunta;
  const linhas = pedido.selecao ? ` (linhas ${pedido.selecao.inicio} a ${pedido.selecao.fim})` : '';
  return `Sobre @${alvo}${linhas}: ${pergunta}`;
}

/** O pedido que acabou de chegar ao Kaiser (botão direito, Ctrl+I, sugestões): o painel o pega e o limpa. */
function criarPerguntaAberta() {
  let atual: PedidoAoKaiser | null = null;
  const ouvintes = new Set<() => void>();
  return {
    obter: (): PedidoAoKaiser | null => atual,
    assinar: (ouvinte: () => void) => {
      ouvintes.add(ouvinte);
      return () => ouvintes.delete(ouvinte);
    },
    abrir: (pedido: PedidoAoKaiser) => {
      atual = pedido;
      ouvintes.forEach((o) => o());
    },
    fechar: () => {
      atual = null;
      ouvintes.forEach((o) => o());
    },
  };
}

export const perguntaAoKaiser = criarPerguntaAberta();
