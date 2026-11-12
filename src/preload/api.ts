// A API que a interface enxerga (`window.mimic`), gerada do inventário do contrato (src/compartilhado/canais.ts): uma
// função fixa para cada canal e uma função de assinatura para cada evento. Não existe função genérica de chamada: nada
// como `chamar(nome, dados)`, e o `ipcRenderer` nunca é exposto. O IPC entra por `PonteDoIpc`, o que deixa a geração
// testável sem o Electron.
import { canaisDoArtefato, eventosDoArtefato, type ApiMimic } from '../compartilhado/canais';
import type { Evento, QualquerCanal } from '../compartilhado/definir';
import { falha } from '../compartilhado/erros';

export interface PonteDoIpc {
  invoke(canal: string, entrada: unknown): Promise<unknown>;
  /** Escuta o canal e devolve a função que desliga. */
  on(canal: string, ouvinte: (dados: unknown) => void): () => void;
}

type Grupos = Record<string, Record<string, unknown>>;

export function construirApi(ipc: PonteDoIpc, canais: readonly QualquerCanal[] = canaisDoArtefato(), eventos: readonly Evento[] = eventosDoArtefato()): ApiMimic {
  const api: Grupos = {};
  for (const canal of canais) {
    const nome = canal.nome;
    // `nome` é fixo nesta função; ela só aceita a entrada. Argumentos a mais são ignorados.
    (api[canal.grupo] ??= {})[canal.acao] = (entrada: unknown = {}): Promise<unknown> =>
      ipc.invoke(nome, entrada).catch(() => falha('INESPERADO'));
  }

  const aoEvento: Grupos = {};
  for (const evento of eventos) {
    // O MessagePort não atravessa a ponte: eventos com porta são entregues pelo preload, por uma mensagem da janela.
    if (evento.comPorta) continue;
    const nome = evento.nome;
    (aoEvento[evento.grupo] ??= {})[evento.acao] = (ouvinte: unknown): (() => void) => {
      if (typeof ouvinte !== 'function') throw new TypeError('o ouvinte do evento precisa ser uma função.');
      return ipc.on(nome, (dados) => (ouvinte as (dados: unknown) => void)(dados));
    };
  }
  return { ...api, aoEvento } as unknown as ApiMimic;
}
