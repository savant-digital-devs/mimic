// "Abrir pasta…" com o foco de R-06.9 (D-135, item 3): pela loja (um seletor por vez) e, com o projeto aberto ou ativado,
// o foco na árvore dele (ou na visão que está na tela, se a árvore estiver escondida). Desde F-17 (R-17.7) a pasta escolhida
// passa por um diálogo ("Adicionar a" ou "Novo workspace"): quem adiciona o projeto pede o foco com `focarProjetoAberto`.
import type { Loja } from '../estado/loja';
import { pedirFoco } from './foco-pendente';
import { pedidoAoAbrir } from './precedencia';

export async function abrirProjetoEFocar(loja: Pick<Loja, 'abrirProjeto' | 'obter'>): Promise<void> {
  const projetoId = await loja.abrirProjeto();
  if (projetoId !== null) focarProjetoAberto(loja, projetoId);
}

/**
 * O foco na árvore (ou na visão na tela) do projeto que acabou de abrir. O pedido espera o desenho seguinte: o diálogo que
 * adicionou ainda está saindo da tela, e o projeto ainda não é o ativo na loja (chega por `projetos.mudou`).
 */
export function focarProjetoAberto(loja: Pick<Loja, 'obter'>, projetoId: string): void {
  pedirFoco(pedidoAoAbrir(loja.obter().memoriaDeFoco.get(projetoId)?.porRegiao ?? {}));
}
