import type { TerminalResumido } from '../compartilhado/canais';
import type { VisaoParaTeste } from '../preload/ponte-teste';

declare global {
  interface Window {
    /** API da interface, exposta pelo preload. */
    mimic: {
      terminais: {
        listar(): Promise<TerminalResumido[]>;
        pedirPorta(terminalId: string, pedidoId: string): Promise<void>;
        aoMudar(ouvinte: (terminal: TerminalResumido) => void): () => void;
      };
    };
    /** Ponte de teste: só existe no artefato de teste. */
    mimicTeste?: {
      registrar(visao: VisaoParaTeste): void;
      registrada(): boolean;
      textoDoTerminal(terminalId: string): string;
      tamanhoDoTerminal(terminalId: string): { colunas: number; linhas: number } | null;
      contarRedimensionamentos(terminalId: string): number;
      lacunasDoTerminal(terminalId: string): { ultima: number; lacunas: number; repetidas: number; linhas: number; caracteres: number };
      marcas(): { nome: string; ms: number }[];
      mostrarTerminal(terminalId: string | null): void;
      escreverNoTerminal(terminalId: string, dados: string): void;
      remontarSessao(terminalId: string): Promise<string>;
      barradas(): Promise<number>;
      criarTerminal(args: string[]): Promise<{ id: string }>;
      encerrarTerminal(terminalId: string): Promise<void>;
    };
  }
}
