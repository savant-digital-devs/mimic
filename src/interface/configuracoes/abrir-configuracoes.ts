// Abrir as configurações do Mimic (R-07.1, R-08.5): o caminho único do atalho Ctrl+vírgula e do botão do pé da barra de
// projetos. Com projeto ativo, é a aba especial na área do editor dele (a visão Terminal muda para Editor, como ao abrir um
// arquivo) e o foco vai ao primeiro controle. Sem projeto não há área do editor: o painel ocupa o lugar da tela inicial.
import { estadoDoEditor } from '../editor/fonte-do-editor';
import type { Loja } from '../estado/loja';
import { pedirFoco } from '../foco/foco-pendente';

/** O `data-foco` do primeiro controle do painel (o interruptor do salvamento automático). */
export const FOCO_DAS_CONFIGURACOES = 'salvamento-automatico';

let semProjeto = false;
/** Onde o foco entra quando o painel sem projeto abrir (o aviso de versão nova pede a linha Atualização, F-18). */
let focoSemProjeto = FOCO_DAS_CONFIGURACOES;
const ouvintes = new Set<() => void>();

/** O painel mostrado sem projeto ativo (no lugar da tela inicial): aberto ou não. */
export const configuracoesSemProjeto = {
  obter: (): boolean => semProjeto,
  assinar(ouvinte: () => void): () => void {
    ouvintes.add(ouvinte);
    return () => {
      ouvintes.delete(ouvinte);
    };
  },
  /** O `data-foco` que o painel sem projeto foca ao abrir; o pedido vale uma vez e volta ao primeiro controle. */
  focoPedido(): string {
    const foco = focoSemProjeto;
    focoSemProjeto = FOCO_DAS_CONFIGURACOES;
    return foco;
  },
  definir(aberto: boolean): void {
    if (semProjeto === aberto) return;
    semProjeto = aberto;
    for (const ouvinte of [...ouvintes]) ouvinte();
  },
};

/** `foco`: o `data-foco` em que o foco entra (o primeiro controle, ou a linha Atualização do aviso de versão nova, F-18). */
export function abrirConfiguracoes(loja: Loja, foco: string = FOCO_DAS_CONFIGURACOES): void {
  const { projetos, ativoId } = loja.obter().projetos;
  const ativo = projetos.find((p) => p.id === ativoId);
  if (!ativo) {
    if (semProjeto) {
      // Já aberto: a Casca não foca de novo; o foco vai direto ao pedido.
      document.querySelector<HTMLElement>(`main [data-foco="${foco}"]`)?.focus();
      return;
    }
    focoSemProjeto = foco;
    configuracoesSemProjeto.definir(true);
    return;
  }
  estadoDoEditor().abrirConfiguracoes(ativo);
  if (ativo.interface.visao === 'terminal') void loja.mudarInterface(ativo.id, { visao: 'editor' });
  pedirFoco({ regiao: 'editor', elemento: foco });
}
