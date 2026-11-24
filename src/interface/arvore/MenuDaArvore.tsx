import type { ProjetoNaBarra } from '../../compartilhado/projetos/visao';
import { Menu } from '../comum/Menu';
import { useLoja } from '../estado/usar-loja';
import { perguntaAoKaiser } from '../kaiser/kaiser';
import { acoesDoPrincipal, type AcoesDaArvore } from './acoes-da-arvore';
import { escolherNoMenu, itensDoMenu, rotuloDoMenu } from './menu-da-arvore';
import type { PedidoDeMenu } from './pedido-de-menu';

interface Propriedades {
  projeto: ProjetoNaBarra;
  pedido: PedidoDeMenu;
  aoFechar(): void;
  acoes?: AcoesDaArvore;
}

/**
 * O menu de contexto da árvore (R-02.11, D-152) sobre o `Menu` da interface: aberto pela árvore com o pedido dela, devolve o
 * foco à âncora ao escolher e ao fechar. Nenhuma ação roda sozinha; nenhum caminho absoluto sai daqui (D-050). Os itens e o
 * que cada escolha chama estão em `menu-da-arvore.ts`.
 */
export function MenuDaArvore({ projeto, pedido, aoFechar, acoes = acoesDoPrincipal(window.mimic) }: Propriedades) {
  const loja = useLoja();
  const base = { projetoId: projeto.id, pastaId: projeto.pastaId };

  const escolher = (id: string) => {
    aoFechar();
    // D-259: "Perguntar ao Kaiser" abre o diálogo do Kaiser sobre o item.
    if (id === 'kaiser' && pedido.alvo.tipo === 'item') {
      perguntaAoKaiser.abrir({ projetoId: projeto.id, relativo: pedido.alvo.relativo });
      return;
    }
    void escolherNoMenu(id, pedido.alvo, base, acoes, (texto) => loja.avisarErro(texto));
  };

  return (
    <Menu
      rotulo={rotuloDoMenu(pedido.alvo)}
      itens={itensDoMenu(pedido.alvo)}
      ancora={pedido.ancora}
      ponto={pedido.ponto}
      aoEscolher={escolher}
      aoFechar={aoFechar}
    />
  );
}
