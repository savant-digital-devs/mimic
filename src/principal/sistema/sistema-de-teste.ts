// Substituto do Sistema para o artefato de teste: nada de diálogo, Explorer nem navegador de verdade. É usado só no ramo
// `__MIMIC_TESTE__` do index.ts (o import é estático; quem o tira do build de uso diário é o tree-shaking, conferido por
// testes/artefato-diario/sem-substitutos.test.ts, que procura ORIGEM_DO_SUBSTITUTO no código empacotado).
import type { BrowserWindow } from 'electron';
import { registrar } from '../log/log';
import { criarSistema, type Sistema } from './sistema';

export const ORIGEM_DO_SUBSTITUTO = 'sistema-de-teste';

export interface ControleDoSistemaDeTeste {
  /** O que o próximo seletor devolve (uma vez só); `null` é cancelar. Sem isto, o seletor devolve `null`. */
  proximaPasta(caminho: string | null): void;
  /** O próximo seletor abre e fica aberto até `liberarSeletor`: prova o seletor único com o diálogo ainda na tela. */
  segurarSeletor(): void;
  /** Fecha o seletor segurado com este caminho (ou `null`, cancelado). */
  liberarSeletor(caminho: string | null): void;
  /** Cada seletor aberto (valor vazio), pasta mostrada, link aberto, item marcado no Explorer (`selecionarNoExplorer`) e texto copiado (`copiarTexto`), na ordem. Recusas do Sistema não chegam aqui. */
  chamadas(): Array<{ acao: string; valor: string }>;
}

/** O `Sistema` de verdade (validações incluídas), trocando só o seletor, o `shell.openPath` e o `shell.openExternal`. */
export function criarSistemaDeTeste(janela: () => BrowserWindow | null = () => null): { sistema: Sistema; controle: ControleDoSistemaDeTeste } {
  registrar({ nivel: 'info', origem: ORIGEM_DO_SUBSTITUTO, codigo: 'sistema.substituto_ativo' });
  const chamadas: Array<{ acao: string; valor: string }> = [];
  let proxima: string | null = null;
  let segurando = false;
  let liberacao: { valor: string | null } | undefined;
  let espera: ((valor: string | null) => void) | undefined;

  const sistema = criarSistema(
    janela,
    async (caminho) => {
      chamadas.push({ acao: 'mostrarNoExplorer', valor: caminho });
      return '';
    },
    {
      seletor: () => {
        chamadas.push({ acao: 'escolherPasta', valor: '' });
        if (segurando) {
          if (liberacao) {
            segurando = false;
            const { valor } = liberacao;
            liberacao = undefined;
            return Promise.resolve(valor);
          }
          return new Promise<string | null>((resolver) => {
            espera = resolver;
          });
        }
        const escolhida = proxima;
        proxima = null;
        return Promise.resolve(escolhida);
      },
      abrirExterno: async (url) => {
        chamadas.push({ acao: 'abrirLink', valor: url });
      },
      marcarNoExplorer: (caminho) => {
        chamadas.push({ acao: 'selecionarNoExplorer', valor: caminho });
      },
      escreverNaAreaDeTransferencia: (texto) => {
        chamadas.push({ acao: 'copiarTexto', valor: texto });
      },
    },
  );

  return {
    sistema,
    controle: {
      proximaPasta: (caminho) => {
        proxima = caminho;
      },
      segurarSeletor: () => {
        segurando = true;
        liberacao = undefined;
      },
      liberarSeletor: (caminho) => {
        if (espera) {
          segurando = false;
          const resolver = espera;
          espera = undefined;
          resolver(caminho);
        } else if (segurando) {
          liberacao = { valor: caminho };
        }
      },
      chamadas: () => chamadas.map((c) => ({ ...c })),
    },
  };
}
