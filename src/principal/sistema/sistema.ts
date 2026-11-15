import { clipboard, dialog, shell, type BrowserWindow } from 'electron';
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
  /**
   * Abre o Explorer na pasta-mãe do item, com o item marcado (D-152). Só deve receber o caminho que `conferirItemLocal` devolveu:
   * recusa o que não for caminho local absoluto com unidade (rede e dispositivo, sem chamar o shell). Nunca executa o item.
   */
  selecionarNoExplorer(caminho: string): Promise<Resultado<void>>;
  /**
   * Escreve na área de transferência (só o principal escreve, D-152): de 1 a 32.767 caracteres. `limite` troca o teto para
   * quem copia texto que não é caminho (a seleção do terminal, D-163).
   */
  copiarTexto(texto: string, limite?: number): Resultado<void>;
  /** O texto da área de transferência, vazio se não há texto (colar no terminal, D-163). Acima de `limite` caracteres, recusa. */
  lerTexto(limite: number): Promise<Resultado<string>>;
}

/** As chamadas que o substituto de teste troca, além de `abrirNoShell`. */
export interface FerramentasDoSistema {
  seletor(janela: BrowserWindow | null): Promise<string | null>;
  abrirExterno(url: string): Promise<void>;
  /** `shell.showItemInFolder`; sem ele, o de verdade. */
  marcarNoExplorer?(caminho: string): void;
  /** `clipboard.writeText`; sem ele, o de verdade. */
  escreverNaAreaDeTransferencia?(texto: string): void;
  /** `clipboard.readText`; sem ele, o de verdade. */
  lerDaAreaDeTransferencia?(): string | Promise<string>;
}

export const TAMANHO_MAXIMO_DO_LINK = 2048;
/** Limite do texto copiado (o mesmo de um caminho estendido do Windows). */
export const TAMANHO_MAXIMO_DO_TEXTO_COPIADO = 32767;

const seletorDoWindows: FerramentasDoSistema['seletor'] = async (janela) => {
  const opcoes = { properties: ['openDirectory' as const] };
  const escolha = janela ? await dialog.showOpenDialog(janela, opcoes) : await dialog.showOpenDialog(opcoes);
  return escolha.canceled ? null : (escolha.filePaths[0] ?? null);
};

const ferramentasPadrao = {
  seletor: seletorDoWindows,
  abrirExterno: (url: string) => shell.openExternal(url),
  marcarNoExplorer: (caminho: string) => shell.showItemInFolder(caminho),
  escreverNaAreaDeTransferencia: (texto: string) => clipboard.writeText(texto),
  lerDaAreaDeTransferencia: () => clipboard.readText(),
} satisfies Required<FerramentasDoSistema>;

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

    async selecionarNoExplorer(caminho) {
      // Só o texto decide aqui (o disco já foi conferido por `conferirItemLocal`): caminho local com unidade e sem controle.
      // eslint-disable-next-line no-control-regex
      if (typeof caminho !== 'string' || !/^[a-z]:[\\/]/i.test(caminho) || /[\u0000-\u001f]/.test(caminho)) {
        return falha('ENTRADA_INVALIDA', 'Só caminho local absoluto é mostrado no Explorer.');
      }
      try {
        (ferramentas.marcarNoExplorer ?? ferramentasPadrao.marcarNoExplorer)(caminho);
        return ok(undefined);
      } catch {
        registrar({ nivel: 'aviso', origem: 'sistema', codigo: 'sistema.explorer_recusou' });
        return falha('INESPERADO');
      }
    },

    async lerTexto(limite) {
      try {
        const texto = await (ferramentas.lerDaAreaDeTransferencia ?? ferramentasPadrao.lerDaAreaDeTransferencia)();
        if (typeof texto !== 'string') return ok('');
        // O conteúdo não vai ao log nem à mensagem: só o fato de ser grande demais.
        if (texto.length > limite) return falha('ENTRADA_INVALIDA', 'O texto da área de transferência é grande demais.');
        return ok(texto);
      } catch {
        registrar({ nivel: 'aviso', origem: 'sistema', codigo: 'sistema.area_de_transferencia_recusou' });
        return falha('INESPERADO');
      }
    },

    copiarTexto(texto, limite = TAMANHO_MAXIMO_DO_TEXTO_COPIADO) {
      if (typeof texto !== 'string' || texto.length === 0 || texto.length > limite) {
        return falha('ENTRADA_INVALIDA', limite === TAMANHO_MAXIMO_DO_TEXTO_COPIADO ? 'O texto a copiar precisa ter de 1 a 32.767 caracteres.' : 'O texto a copiar é grande demais.');
      }
      try {
        (ferramentas.escreverNaAreaDeTransferencia ?? ferramentasPadrao.escreverNaAreaDeTransferencia)(texto);
        return ok(undefined);
      } catch {
        registrar({ nivel: 'aviso', origem: 'sistema', codigo: 'sistema.area_de_transferencia_recusou' });
        return falha('INESPERADO');
      }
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
