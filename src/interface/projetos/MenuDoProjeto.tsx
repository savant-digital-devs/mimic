import type { ProjetoNaBarra } from '../../compartilhado/projetos/visao';
import { Menu } from '../comum/Menu';
import type { AcoesDoProjeto } from './acoes-do-projeto';
import { itensDoMenu, type AcaoDoMenu } from './menu-do-projeto';

interface Propriedades {
  projeto: ProjetoNaBarra;
  /** O ícone do projeto na barra: o menu aparece ao lado dele e devolve o foco a ele. */
  ancora: HTMLElement;
  acoes: AcoesDoProjeto;
  aoAbrirConfiguracoes(): void;
  /**
   * "Fechar projeto" ou "Remover da lista" foi escolhido: o ícone vai sair da barra (quem abre cuida do foco). A promessa
   * diz se o principal aceitou (`false`: o ícone fica).
   */
  aoSairDaBarra(pedido: Promise<boolean>): void;
  aoFechar(): void;
}

/**
 * O menu do projeto (R-07.2), aberto pelo botão direito, pela tecla de menu ou por Shift+F10 no ícone: "Configurações do
 * projeto", "Mostrar no Explorer" e "Fechar projeto"; no indisponível, só "Remover da lista" (até a fatia 08 remove e fecha
 * direto: o projeto ainda não tem aba nem terminal próprios, F-14). As ações vão ao principal; o resultado chega pela
 * `projetos.mudou` e os erros pela lista de avisos.
 */
export function MenuDoProjeto({ projeto, ancora, acoes, aoAbrirConfiguracoes, aoSairDaBarra, aoFechar }: Propriedades) {
  const itens = itensDoMenu(projeto).map((item) => ({ id: item.acao, rotulo: item.rotulo }));

  const escolher = (acao: AcaoDoMenu) => {
    aoFechar();
    switch (acao) {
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
    }
  };

  return <Menu rotulo={projeto.nome} itens={itens} ancora={ancora} aoEscolher={(id) => escolher(id as AcaoDoMenu)} aoFechar={aoFechar} />;
}
