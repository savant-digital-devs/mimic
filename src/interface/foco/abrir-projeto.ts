// "Abrir projeto" com o foco de R-06.9 (D-135, item 3): pela loja (um seletor por vez) e, com o projeto aberto ou ativado,
// o foco na árvore dele (ou na visão que está na tela, se a árvore estiver escondida).
import type { Loja } from '../estado/loja';
import { pedirFoco } from './foco-pendente';
import { pedidoAoAbrir } from './precedencia';

export async function abrirProjetoEFocar(loja: Pick<Loja, 'abrirProjeto' | 'obter'>): Promise<void> {
  const projetoId = await loja.abrirProjeto();
  // Só se ele é o ativo agora: outro pedido pode ter trocado o ativo enquanto a resposta vinha.
  if (projetoId === null || loja.obter().projetos.ativoId !== projetoId) return;
  pedirFoco(pedidoAoAbrir(loja.obter().memoriaDeFoco.get(projetoId)?.porRegiao ?? {}));
}
