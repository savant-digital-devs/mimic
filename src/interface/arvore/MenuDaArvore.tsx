import { motivoDe, type Resultado } from '../../compartilhado/erros';
import type { ProjetoNaBarra } from '../../compartilhado/projetos/visao';
import {
  ATUALIZAR,
  COPIAR_CAMINHO,
  COPIAR_CAMINHO_RELATIVO,
  falhaAoAtualizarArvore,
  falhaAoCopiarCaminho,
  falhaAoMostrarNoExplorer,
  MENU_DA_ARVORE,
  MENU_DO_ITEM,
  MOSTRAR_NO_EXPLORER,
} from '../../compartilhado/textos';
import { Menu, type ItemDeMenu } from '../comum/Menu';
import { useLoja } from '../estado/usar-loja';
import { acoesDoPrincipal, type AcoesDaArvore } from './acoes-da-arvore';
import type { PedidoDeMenu } from './pedido-de-menu';

interface Propriedades {
  projeto: ProjetoNaBarra;
  pedido: PedidoDeMenu;
  aoFechar(): void;
  acoes?: AcoesDaArvore;
}

type Acao = 'copiar' | 'copiar-relativo' | 'explorer' | 'atualizar';

/** R-02.11 e a pergunta 2: no item, as três ações e "Atualizar" por último; no espaço vazio, só "Atualizar". */
function itensDoMenu(pedido: PedidoDeMenu): Array<ItemDeMenu & { id: Acao }> {
  const atualizar = { id: 'atualizar' as const, rotulo: ATUALIZAR };
  if (pedido.alvo.tipo === 'vazio') return [atualizar];
  return [
    { id: 'copiar', rotulo: COPIAR_CAMINHO },
    { id: 'copiar-relativo', rotulo: COPIAR_CAMINHO_RELATIVO },
    { id: 'explorer', rotulo: MOSTRAR_NO_EXPLORER },
    atualizar,
  ];
}

/**
 * Recusa vira aviso publicado pelo principal (tarefa 5 e tarefa 11). O canal que rejeita (falha de IPC) não tem resposta do
 * principal: vira aviso de erro criado na interface, e no artefato de teste também vai ao console.
 */
function seguir(chamada: () => Promise<Resultado<null>>, aoRejeitar: () => void): void {
  // `then` também pega o erro lançado na hora (a ponte que nem chegou a mandar).
  Promise.resolve().then(chamada).catch((erro: unknown) => {
    if (__MIMIC_TESTE__) console.error('Ação do menu da árvore rejeitada pelo canal.', erro);
    aoRejeitar();
  });
}

/**
 * O menu de contexto da árvore (R-02.11, D-152) sobre o `Menu` da interface: aberto pela árvore com o pedido dela, devolve o
 * foco à âncora ao escolher e ao fechar. Nenhuma ação roda sozinha; nenhum caminho absoluto sai daqui (D-050).
 */
export function MenuDaArvore({ projeto, pedido, aoFechar, acoes = acoesDoPrincipal(window.mimic) }: Propriedades) {
  const loja = useLoja();
  const itens = itensDoMenu(pedido);
  const base = { projetoId: projeto.id, pastaId: projeto.pastaId };
  const avisar = (texto: (motivo: string) => string) => () => loja.avisarErro(texto(motivoDe('INESPERADO')));

  const escolher = (id: string) => {
    aoFechar();
    const alvo = pedido.alvo;
    if (id === 'atualizar') return seguir(() => acoes.atualizar(base), avisar(falhaAoAtualizarArvore));
    if (alvo.tipo !== 'item') return;
    if (id === 'copiar') return seguir(() => acoes.copiarCaminho({ ...base, relativo: alvo.relativo, forma: 'absoluto' }), avisar(falhaAoCopiarCaminho));
    if (id === 'copiar-relativo') return seguir(() => acoes.copiarCaminho({ ...base, relativo: alvo.relativo, forma: 'relativo' }), avisar(falhaAoCopiarCaminho));
    if (id === 'explorer') return seguir(() => acoes.mostrarNoExplorer({ ...base, relativo: alvo.relativo }), avisar(falhaAoMostrarNoExplorer));
  };

  return (
    <Menu
      rotulo={pedido.alvo.tipo === 'item' ? MENU_DO_ITEM : MENU_DA_ARVORE}
      itens={itens}
      ancora={pedido.ancora}
      ponto={pedido.ponto}
      aoEscolher={escolher}
      aoFechar={aoFechar}
    />
  );
}
