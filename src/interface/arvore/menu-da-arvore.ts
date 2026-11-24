// O que o menu de contexto da árvore oferece e o que cada escolha chama (plano 04, tarefa 9, R-02.11, D-152). Puro: sem DOM
// nem React, para ser testado sem janela; `MenuDaArvore.tsx` só desenha o `Menu` com isto.
import { motivoDe, type Resultado } from '../../compartilhado/erros';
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
import type { AcoesDaArvore } from './acoes-da-arvore';
import type { PedidoDeMenu } from './pedido-de-menu';

export type AcaoDoMenuDaArvore = 'kaiser' | 'copiar' | 'copiar-relativo' | 'explorer' | 'atualizar';

/** D-259: o primeiro item do menu de um arquivo ou pasta. */
export const PERGUNTAR_AO_KAISER = 'Perguntar ao Kaiser…';

export interface ItemDoMenuDaArvore {
  id: AcaoDoMenuDaArvore;
  rotulo: string;
}

type Alvo = PedidoDeMenu['alvo'];

/** R-02.11 e a pergunta 2: no item, as três ações e "Atualizar" por último; no espaço vazio, só "Atualizar". */
export function itensDoMenu(alvo: Alvo): ItemDoMenuDaArvore[] {
  const atualizar = { id: 'atualizar' as const, rotulo: ATUALIZAR };
  if (alvo.tipo === 'vazio') return [atualizar];
  return [
    { id: 'kaiser', rotulo: PERGUNTAR_AO_KAISER },
    { id: 'copiar', rotulo: COPIAR_CAMINHO },
    { id: 'copiar-relativo', rotulo: COPIAR_CAMINHO_RELATIVO },
    { id: 'explorer', rotulo: MOSTRAR_NO_EXPLORER },
    atualizar,
  ];
}

/** Nome acessível do menu. */
export function rotuloDoMenu(alvo: Alvo): string {
  return alvo.tipo === 'item' ? MENU_DO_ITEM : MENU_DA_ARVORE;
}

/**
 * Recusa vira aviso publicado pelo principal (tarefa 5 e tarefa 11). O canal que rejeita (falha de IPC) não tem resposta do
 * principal: vira aviso de erro criado na interface, e no artefato de teste também vai ao console. Resolve quando a chamada
 * termina (a tela não espera; o teste sim).
 */
function seguir(chamada: () => Promise<Resultado<null>>, aoRejeitar: () => void): Promise<void> {
  // `then` também pega o erro lançado na hora (a ponte que nem chegou a mandar).
  return Promise.resolve()
    .then(chamada)
    .then(
      () => undefined,
      (erro: unknown) => {
        if (__MIMIC_TESTE__) console.error('Ação do menu da árvore rejeitada pelo canal.', erro);
        aoRejeitar();
      },
    );
}

/**
 * A escolha `id` no menu do `alvo`: chama a ação fixa com só `projetoId` + `pastaId` + relativo (D-050, nunca caminho
 * absoluto) e, se o canal rejeitar, `avisarErro` com o texto da falha. Escolha que não cabe no alvo não chama nada.
 */
export function escolherNoMenu(
  id: string,
  alvo: Alvo,
  base: { projetoId: string; pastaId: string },
  acoes: AcoesDaArvore,
  avisarErro: (texto: string) => void,
): Promise<void> {
  const avisar = (texto: (motivo: string) => string) => () => avisarErro(texto(motivoDe('INESPERADO')));
  if (id === 'atualizar') return seguir(() => acoes.atualizar(base), avisar(falhaAoAtualizarArvore));
  if (alvo.tipo !== 'item') return Promise.resolve();
  const relativo = alvo.relativo;
  if (id === 'copiar') return seguir(() => acoes.copiarCaminho({ ...base, relativo, forma: 'absoluto' }), avisar(falhaAoCopiarCaminho));
  if (id === 'copiar-relativo') return seguir(() => acoes.copiarCaminho({ ...base, relativo, forma: 'relativo' }), avisar(falhaAoCopiarCaminho));
  if (id === 'explorer') return seguir(() => acoes.mostrarNoExplorer({ ...base, relativo }), avisar(falhaAoMostrarNoExplorer));
  return Promise.resolve();
}
