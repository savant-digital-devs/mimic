import { dialog, shell, type BrowserWindow } from 'electron';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import { conferirPastaLocal } from '../arquivos/conferir-pasta-local';
import { registrar } from '../log/log';

/** Tudo o que o Mimic pede ao Windows fora da própria janela. É o único ponto de pasta, Explorer e link do principal. */
export interface Sistema {
  /** Abre o seletor de pasta do Windows; `null` se cancelado. Um só seletor por vez: chamadas durante um aberto dividem a promessa dele. */
  escolherPasta(): Promise<string | null>;
  /** Mostra uma pasta local no Explorer. Recusa o que não for pasta de verdade (arquivo, link, rede). */
  mostrarNoExplorer(caminhoReal: string): Promise<Resultado<void>>;
  /** Abre `http:` ou `https:` no navegador padrão: absoluta, sem usuário e senha, até 2.048 caracteres. */
  abrirLink(url: string): Promise<Resultado<void>>;
}

/** As duas chamadas que o substituto de teste troca, além de `abrirNoShell`. */
export interface FerramentasDoSistema {
  seletor(janela: BrowserWindow | null): Promise<string | null>;
  abrirExterno(url: string): Promise<void>;
}

export const TAMANHO_MAXIMO_DO_LINK = 2048;

const seletorDoWindows: FerramentasDoSistema['seletor'] = async (janela) => {
  const opcoes = { properties: ['openDirectory' as const] };
  const escolha = janela ? await dialog.showOpenDialog(janela, opcoes) : await dialog.showOpenDialog(opcoes);
  return escolha.canceled ? null : (escolha.filePaths[0] ?? null);
};

const ferramentasPadrao: FerramentasDoSistema = {
  seletor: seletorDoWindows,
  abrirExterno: (url) => shell.openExternal(url),
};

/** Só o texto decide: o endereço precisa ser um URL absoluto `http(s):` com servidor, sem credencial, sem controle e curto. */
function linkValido(url: string): string | null {
  if (typeof url !== 'string' || url.length === 0 || url.length > TAMANHO_MAXIMO_DO_LINK) return null;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000- \u007f]/.test(url)) return null;
  let endereco: URL;
  try {
    endereco = new URL(url);
  } catch {
    return null;
  }
  if (endereco.protocol !== 'http:' && endereco.protocol !== 'https:') return null;
  if (endereco.username !== '' || endereco.password !== '' || endereco.hostname === '') return null;
  return endereco.href.length > TAMANHO_MAXIMO_DO_LINK ? null : endereco.href;
}

/**
 * `abrirNoShell` é o `shell.openPath` (devolve o texto do erro, ou vazio); a pasta chega a ele com barra final.
 * `ferramentas` existe para o substituto de teste trocar o seletor e a abertura de link.
 */
export function criarSistema(
  janela: () => BrowserWindow | null,
  abrirNoShell: (caminho: string) => Promise<string> = (caminho) => shell.openPath(caminho),
  ferramentas: FerramentasDoSistema = ferramentasPadrao,
): Sistema {
  let seletorAberto: Promise<string | null> | null = null;

  return {
    escolherPasta() {
      seletorAberto ??= ferramentas.seletor(janela()).finally(() => {
        seletorAberto = null;
      });
      return seletorAberto;
    },

    async mostrarNoExplorer(caminhoReal) {
      const conferida = await conferirPastaLocal(caminhoReal);
      if (!conferida.ok) return conferida;
      const recusa = await abrirNoShell(conferida.valor);
      if (recusa !== '') {
        // O texto do Windows pode levar caminho: ao log vai só o fato.
        registrar({ nivel: 'aviso', origem: 'sistema', codigo: 'sistema.explorer_recusou' });
        return falha('INESPERADO');
      }
      return ok(undefined);
    },

    async abrirLink(url) {
      const endereco = linkValido(url);
      if (endereco === null) return falha('ENTRADA_INVALIDA', 'Só endereços http e https são abertos.');
      try {
        await ferramentas.abrirExterno(endereco);
        return ok(undefined);
      } catch {
        registrar({ nivel: 'aviso', origem: 'sistema', codigo: 'sistema.link_recusado' });
        return falha('INESPERADO');
      }
    },
  };
}
