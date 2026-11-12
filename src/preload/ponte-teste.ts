// Ponte de teste (`window.mimicTeste`): só existe no artefato de teste. O build de uso diário a elimina em tempo de
// build, porque a única chamada fica sob `if (__MIMIC_TESTE__)` em preload/index.ts.
//
// O que há para olhar (o texto do xterm, os tamanhos, as marcas de tempo) vive na página, no mundo principal; o preload
// roda em mundo isolado. Por isso a interface se registra aqui (gancho-teste.ts) e esta ponte repassa os pedidos do teste.
import { contextBridge, ipcRenderer } from 'electron';
import { CANAIS_DE_TESTE } from '../compartilhado/canais-teste';

/** O que a interface registra para o teste consultar. */
export interface VisaoParaTeste {
  texto(terminalId: string): string;
  tamanho(terminalId: string): { colunas: number; linhas: number } | null;
  redimensionamentos(terminalId: string): number;
  lacunas(terminalId: string): { ultima: number; lacunas: number; repetidas: number; linhas: number; caracteres: number };
  marcas(): { nome: string; ms: number }[];
  mostrar(terminalId: string | null): void;
  escrever(terminalId: string, dados: string): void;
  /** Monta, desmonta e monta de novo uma sessão (como o StrictMode) e devolve o começo da saída que a segunda recebeu. */
  remontar(terminalId: string): Promise<string>;
}

export function instalarPonteDeTeste(): void {
  let visao: VisaoParaTeste | undefined;
  const exigir = (): VisaoParaTeste => {
    if (!visao) throw new Error('a interface ainda não se registrou na ponte de teste');
    return visao;
  };
  contextBridge.exposeInMainWorld('mimicTeste', {
    registrar: (nova: VisaoParaTeste): void => {
      visao = nova;
    },
    registrada: (): boolean => visao !== undefined,
    textoDoTerminal: (terminalId: string): string => exigir().texto(terminalId),
    tamanhoDoTerminal: (terminalId: string) => exigir().tamanho(terminalId),
    contarRedimensionamentos: (terminalId: string): number => exigir().redimensionamentos(terminalId),
    lacunasDoTerminal: (terminalId: string) => exigir().lacunas(terminalId),
    marcas: () => exigir().marcas(),
    mostrarTerminal: (terminalId: string | null): void => exigir().mostrar(terminalId),
    escreverNoTerminal: (terminalId: string, dados: string): void => exigir().escrever(terminalId, dados),
    remontarSessao: (terminalId: string): Promise<string> => exigir().remontar(terminalId),
    barradas: (): Promise<number> => ipcRenderer.invoke(CANAIS_DE_TESTE.barradas) as Promise<number>,
    criarTerminal: (args: string[]): Promise<{ id: string }> => ipcRenderer.invoke(CANAIS_DE_TESTE.criarTerminal, args) as Promise<{ id: string }>,
    encerrarTerminal: (terminalId: string): Promise<void> => ipcRenderer.invoke(CANAIS_DE_TESTE.encerrarTerminal, terminalId) as Promise<void>,
  });
}
