import type { ApiMimic } from '../compartilhado/canais';
import type { VisaoParaTeste } from '../preload/ponte-teste';

declare global {
  interface Window {
    /** API da interface, exposta pelo preload. */
    mimic: ApiMimic;
    /** Ponte de teste: só existe no artefato de teste. */
    mimicTeste?: {
      registrar(visao: VisaoParaTeste): void;
      registrada(): boolean;
      textoDoTerminal(terminalId: string): string;
      tamanhoDoTerminal(terminalId: string): { colunas: number; linhas: number } | null;
      contarRedimensionamentos(terminalId: string): number;
      lacunasDoTerminal(terminalId: string): { ultima: number; lacunas: number; repetidas: number; linhas: number; caracteres: number };
      marcas(): { nome: string; ms: number; detalhe?: string }[];
      mostrarTerminal(terminalId: string | null): void;
      escreverNoTerminal(terminalId: string, dados: string): void;
      remontarSessao(terminalId: string): Promise<string>;
      simularAvisoNovo(aviso: { id: string; nivel: 'erro' | 'aviso'; texto: string }): void;
      segurarArvore(): void;
      liberarArvore(): void;
      sistema: {
        proximaPasta(caminho: string | null): Promise<void>;
        segurarSeletor(): Promise<void>;
        liberarSeletor(caminho: string | null): Promise<void>;
        chamadas(): Promise<Array<{ acao: string; valor: string }>>;
      };
      barradas(): Promise<number>;
      criarTerminal(args: string[]): Promise<{ id: string }>;
      encerrarTerminal(terminalId: string): Promise<void>;
    };
  }
}
