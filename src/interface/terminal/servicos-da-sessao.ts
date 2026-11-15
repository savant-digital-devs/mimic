// Monta os serviços que cada sessão de terminal usa fora dela (`ServicosDaSessao`): a porta com o processo de terminais, a
// área de transferência e os links pelo principal, e o que é da tela (confirmação de colagem, dica do link, avisos). Sem
// React e sem `window`: tudo entra por parâmetro, para testar sem Electron.
import { motivoDe, type CodigoErro } from '../../compartilhado/erros';
import { falhaAoAbrirLink, falhaAoColarNoTerminal, falhaAoCopiarDoTerminal } from '../../compartilhado/textos';
import type { SistemaDoTerminal } from './fonte-dos-terminais';
import type { PortaDoTerminal } from './porta-terminais';
import type { LinkApontado, ServicosDaSessao } from './sessao-terminal';

/** O que a área de terminais oferece às sessões. */
export interface TelaDosTerminais {
  /** Abre o diálogo com o texto; resolve com a resposta (Esc e "Cancelar": falso). */
  confirmarColagem(texto: string): Promise<boolean>;
  apontarLink(link: LinkApontado | null): void;
  /** Aviso flutuante de erro, criado na interface (o principal não respondeu ou recusou). */
  avisarErro(texto: string): void;
  definirTitulo(terminalId: string, titulo: string): void;
}

/** O `<motivo>` do aviso para o código que voltou do canal (o estado de aba `CONFLITO_DISCO` nunca vira motivo). */
export function motivoDoCodigo(codigo: CodigoErro): string {
  return motivoDe(codigo === 'CONFLITO_DISCO' ? 'INESPERADO' : codigo);
}

export function criarServicosDaSessao(sistema: SistemaDoTerminal, tela: TelaDosTerminais, abrirPorta: (terminalId: string) => Promise<PortaDoTerminal>): ServicosDaSessao {
  return {
    abrirPorta,

    async lerAreaDeTransferencia() {
      const lido = await sistema.lerAreaDeTransferencia().catch(() => null);
      if (lido?.ok) return lido.valor.texto;
      tela.avisarErro(falhaAoColarNoTerminal(motivoDoCodigo(lido?.erro.codigo ?? 'INESPERADO')));
      return null;
    },

    copiar(texto) {
      void sistema
        .escreverNaAreaDeTransferencia(texto)
        .catch(() => null)
        .then((copiado) => {
          if (!copiado?.ok) tela.avisarErro(falhaAoCopiarDoTerminal(motivoDoCodigo(copiado?.erro.codigo ?? 'INESPERADO')));
        });
    },

    confirmarColagem: (texto) => tela.confirmarColagem(texto),

    abrirLink(url) {
      // Link bloqueado responde `ok` com `aberto: false`, e o aviso "Link bloqueado: <esquema>" já veio do principal.
      void sistema
        .abrirLink(url)
        .catch(() => null)
        .then((aberto) => {
          if (!aberto?.ok) tela.avisarErro(falhaAoAbrirLink(motivoDoCodigo(aberto?.erro.codigo ?? 'INESPERADO')));
        });
    },

    aoTitulo: (terminalId, titulo) => tela.definirTitulo(terminalId, titulo),
    aoApontarLink: (link) => tela.apontarLink(link),
  };
}
