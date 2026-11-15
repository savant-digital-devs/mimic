// Abrir as configurações do Mimic (R-07.1, R-08.5): o caminho único do atalho Ctrl+vírgula e do botão do pé da barra de
// projetos. Com projeto ativo, é a aba especial na área do editor dele (a visão Terminal muda para Editor, como ao abrir um
// arquivo) e o foco vai ao primeiro controle. Sem projeto não há área do editor: o painel ocupa o lugar da tela inicial.
import { estadoDoEditor } from '../editor/fonte-do-editor';
import type { Loja } from '../estado/loja';
import { pedirFoco } from '../foco/foco-pendente';

/** O `data-foco` do primeiro controle do painel (o interruptor do salvamento automático). */
export const FOCO_DAS_CONFIGURACOES = 'salvamento-automatico';

let semProjeto = false;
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
  definir(aberto: boolean): void {
    if (semProjeto === aberto) return;
    semProjeto = aberto;
    for (const ouvinte of [...ouvintes]) ouvinte();
  },
};

export function abrirConfiguracoes(loja: Loja): void {
  const { projetos, ativoId } = loja.obter().projetos;
  const ativo = projetos.find((p) => p.id === ativoId);
  if (!ativo) {
    configuracoesSemProjeto.definir(true);
    return;
  }
  estadoDoEditor().abrirConfiguracoes(ativo);
  if (ativo.interface.visao === 'terminal') void loja.mudarInterface(ativo.id, { visao: 'editor' });
  pedirFoco({ regiao: 'editor', elemento: FOCO_DAS_CONFIGURACOES });
}
