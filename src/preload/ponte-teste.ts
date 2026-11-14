// Ponte de teste (`window.mimicTeste`): só existe no artefato de teste. O build de uso diário a elimina em tempo de
// build, porque a única chamada fica sob `if (__MIMIC_TESTE__)` em preload/index.ts.
//
// O que há para olhar (o texto do xterm, os tamanhos, as marcas de tempo) vive na página, no mundo principal; o preload
// roda em mundo isolado. Por isso a interface se registra aqui (gancho-teste.ts) e esta ponte repassa os pedidos do teste.
import { contextBridge } from 'electron';
import type { ApiMimic } from '../compartilhado/canais';
import type { Resultado } from '../compartilhado/erros';

/** O que a interface registra para o teste consultar. */
export interface VisaoParaTeste {
  texto(terminalId: string): string;
  tamanho(terminalId: string): { colunas: number; linhas: number } | null;
  redimensionamentos(terminalId: string): number;
  lacunas(terminalId: string): { ultima: number; lacunas: number; repetidas: number; linhas: number; caracteres: number };
  marcas(): { nome: string; ms: number }[];
  mostrar(terminalId: string | null): void;
  escrever(terminalId: string, dados: string): void;
  /** Entrega à loja da interface um aviso como se tivesse chegado por `avisos.novo` (o prazo de 8 s é contado na interface, D-120). */
  simularAviso(aviso: { id: string; nivel: 'erro' | 'aviso'; texto: string }): void;
  /** Segura as respostas de `arvore.listarPasta` na interface até `liberarArvore` (estado "carregando" da árvore, R-06.10). */
  segurarArvore(): void;
  liberarArvore(): void;
  /** Monta, desmonta e monta de novo uma sessão (como o StrictMode) e devolve o começo da saída que a segunda recebeu. */
  remontar(terminalId: string): Promise<string>;
}

/** A ponte repassa os canais de teste do contrato (grupo `teste` da API gerada); falha do principal vira exceção na página. */
function valorDe<T>(resultado: Resultado<T>): T {
  if (!resultado.ok) throw new Error(`o canal de teste falhou: ${resultado.erro.codigo}`);
  return resultado.valor;
}

export function instalarPonteDeTeste(api: ApiMimic): void {
  const canais = () => {
    if (!api.teste) throw new Error('a API de teste não está disponível neste artefato');
    return api.teste;
  };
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
    simularAvisoNovo: (aviso: { id: string; nivel: 'erro' | 'aviso'; texto: string }): void => exigir().simularAviso(aviso),
    segurarArvore: (): void => exigir().segurarArvore(),
    liberarArvore: (): void => exigir().liberarArvore(),
    /** Controle do Sistema de teste no principal: quem escolhe a pasta é o teste, nunca um diálogo. */
    sistema: {
      proximaPasta: async (caminho: string | null): Promise<void> => void valorDe(await canais().sistemaProximaPasta({ caminho })),
      segurarSeletor: async (): Promise<void> => void valorDe(await canais().sistemaSegurarSeletor({})),
      liberarSeletor: async (caminho: string | null): Promise<void> => void valorDe(await canais().sistemaLiberarSeletor({ caminho })),
      chamadas: async (): Promise<Array<{ acao: string; valor: string }>> => valorDe(await canais().sistemaChamadas({})).chamadas,
    },
    barradas: async (): Promise<number> => valorDe(await canais().barradas({})).total,
    criarTerminal: async (args: string[]): Promise<{ id: string }> => valorDe(await canais().criarTerminal({ args })),
    encerrarTerminal: async (terminalId: string): Promise<void> => void valorDe(await canais().encerrarTerminal({ terminalId })),
  });
}
