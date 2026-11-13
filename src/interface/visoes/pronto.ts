// Quando a área principal marca `pronto` (CA-G.4, I-5): com o projeto ativo disponível, depois de a árvore terminar a
// primeira leitura (ou já, com a árvore fora da tela); indisponível, logo no primeiro desenho, porque não há árvore para
// esperar; verificando, ainda não (o estado final chega pelo principal).
import type { EstadoDoProjeto } from '../estado/contrato';

export function prontoParaMarcar(estado: EstadoDoProjeto, arvoreNaTela: boolean, arvoreLida: boolean): boolean {
  if (estado === 'indisponivel') return true;
  if (estado === 'verificando') return false;
  return !arvoreNaTela || arvoreLida;
}
