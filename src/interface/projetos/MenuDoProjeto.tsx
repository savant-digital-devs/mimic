import type { ProjetoNaBarra } from '../../compartilhado/projetos/visao';
import { Menu, type ItemDeMenu } from '../comum/Menu';
import type { AcoesDoProjeto } from './acoes-do-projeto';
import { itensDoMenu, type AcaoDoMenu, type DestinoDoProjeto } from './menu-do-projeto';

/** Os itens do submenu "Mover para…" levam o id do workspace depois deste prefixo. */
const PREFIXO_DO_DESTINO = 'mover:';

interface Propriedades {
  projeto: ProjetoNaBarra;
  /** De onde o menu abriu (a opção do seletor ou o "⋯"): o menu aparece ao lado dela e devolve o foco a ela. */
  ancora: HTMLElement;
  acoes: AcoesDoProjeto;
  /** Os outros workspaces abertos, na ordem da coluna: o submenu de "Mover para…" (R-17.10). */
  outrosWorkspaces: readonly DestinoDoProjeto[];
  aoAbrirConfiguracoes(): void;
  /**
   * "Fechar projeto", "Remover da lista" ou "Mover para…" foi escolhido: o projeto vai sair da lista do seletor (quem abre cuida
   * do foco). A promessa diz se o principal aceitou (`false`: o projeto fica).
   */
  aoSairDaBarra(pedido: Promise<boolean>): void;
  aoFechar(): void;
}

/**
 * O menu do projeto (R-07.2, alterado por F-17), aberto pelo botão direito, pela tecla de menu ou por Shift+F10 numa opção do
 * seletor de projetos, ou pelo "⋯" ao lado dele (R-17.4): "Configurações do projeto", "Mostrar no Explorer", "Mover para…" (um
 * submenu com os outros workspaces) e "Fechar projeto"; no indisponível, só "Remover da lista". As ações vão ao principal; o
 * resultado chega pela `projetos.mudou` e os erros pela lista de avisos.
 */
export function MenuDoProjeto({ projeto, ancora, acoes, outrosWorkspaces, aoAbrirConfiguracoes, aoSairDaBarra, aoFechar }: Propriedades) {
  const itens: ItemDeMenu[] = itensDoMenu(projeto, outrosWorkspaces).map((item) => ({
    id: item.acao,
    rotulo: item.rotulo,
    ...(item.destinos === undefined ? {} : { submenu: item.destinos.map((d) => ({ id: `${PREFIXO_DO_DESTINO}${d.id}`, rotulo: d.nome })) }),
  }));

  const escolher = (id: string) => {
    aoFechar();
    if (id.startsWith(PREFIXO_DO_DESTINO)) {
      aoSairDaBarra(acoes.moverPara(projeto.id, id.slice(PREFIXO_DO_DESTINO.length)));
      return;
    }
    switch (id as AcaoDoMenu) {
      case 'configuracoes':
        aoAbrirConfiguracoes();
        return;
      case 'explorer':
        void acoes.mostrarNoExplorer(projeto.id);
        return;
      case 'fechar':
        aoSairDaBarra(acoes.fechar(projeto.id));
        return;
      case 'remover':
        aoSairDaBarra(acoes.removerDaLista(projeto.id));
        return;
      case 'mover':
        // O próprio item só abre o submenu.
        return;
    }
  };

  return <Menu rotulo={projeto.nome} itens={itens} ancora={ancora} aoEscolher={escolher} aoFechar={aoFechar} />;
}
