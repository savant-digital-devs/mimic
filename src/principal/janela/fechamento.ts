// O fechamento da janela (F-14, D-058, D-190): fechar não fecha na hora. O principal segura o `close`, pede à interface que
// cuide das pendências (gravar o que o salvamento automático grava, esperar as gravações em andamento, perguntar pelo resto)
// e só fecha quando ela confirma. Quem conhece as abas sujas e o diálogo é a interface; daqui só sai o pedido.
//
// A interface pode não estar lá para responder (não carregou, caiu, travou): nesse caso a janela fecha mesmo assim, e as
// cópias de recuperação (F-13) ficam no disco para a próxima abertura. Sem Electron aqui: a janela, o pedido e o relógio são
// injetados.

/** O que se usa da janela (a `BrowserWindow` serve). */
export interface JanelaQueFecha {
  on(evento: 'close', ouvinte: (evento: { preventDefault(): void }) => void): unknown;
  close(): void;
  isDestroyed(): boolean;
}

export interface RelogioDoFechamento {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(alca: unknown): void;
}

export interface DependenciasDoFechamento {
  janela: JanelaQueFecha;
  /** Manda `fechamento.pedido` à interface. `false`: ela não tem como responder (não carregou ou caiu) e a janela fecha direto. */
  pedir(): boolean;
  /** Fechamento normal confirmado (CA-13.3): apaga as cópias de recuperação. A janela só fecha depois, dentro de `prazoDaLimpezaMs`. */
  aoConfirmar(): Promise<void>;
  relogio?: RelogioDoFechamento;
  /** Quanto a interface tem para dizer que recebeu o pedido. Padrão: 3000 ms. */
  prazoDoRecebimentoMs?: number;
  /** Quanto a limpeza das cópias pode segurar a janela. Padrão: 2000 ms. */
  prazoDaLimpezaMs?: number;
}

export interface Fechamento {
  /** A interface recebeu o pedido: daqui em diante quem decide é ela (e a pessoa, no diálogo), sem prazo. */
  recebido(): void;
  /** Nada pendente, ou a pessoa confirmou: limpa as cópias e fecha. */
  confirmar(): void;
  /** "Cancelar" no diálogo, ou a interface recarregou ou caiu no meio da pergunta: a janela continua aberta. */
  cancelar(): void;
  /** A sessão do Windows está terminando (R-13.3): a janela fecha sem pergunta e as cópias de recuperação ficam. */
  sessaoEncerrando(): void;
}

export const PRAZO_DO_RECEBIMENTO_MS = 3_000;
export const PRAZO_DA_LIMPEZA_MS = 2_000;

const RELOGIO_REAL: RelogioDoFechamento = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (alca) => clearTimeout(alca as ReturnType<typeof setTimeout>),
};

export function instalarFechamento(deps: DependenciasDoFechamento): Fechamento {
  const { janela } = deps;
  const relogio = deps.relogio ?? RELOGIO_REAL;
  let estado: 'aberta' | 'perguntando' | 'liberada' = 'aberta';
  let prazo: unknown;

  const pararPrazo = (): void => {
    if (prazo !== undefined) relogio.clearTimeout(prazo);
    prazo = undefined;
  };

  const fechar = (): void => {
    pararPrazo();
    estado = 'liberada';
    if (!janela.isDestroyed()) janela.close();
  };

  /** Pedido que lança é interface que não responde: a janela fecha direto. */
  const pedirSemLancar = (): boolean => {
    try {
      return deps.pedir();
    } catch {
      return false;
    }
  };

  janela.on('close', (evento) => {
    if (estado === 'liberada') return;
    if (estado === 'perguntando') {
      // Já há um pedido com a interface (talvez com o diálogo na tela): o segundo clique não abre outro.
      evento.preventDefault();
      return;
    }
    if (!pedirSemLancar()) {
      estado = 'liberada';
      return;
    }
    evento.preventDefault();
    estado = 'perguntando';
    // A interface que não responde nem "recebi" está travada: não segura o Mimic aberto. As cópias de recuperação ficam.
    prazo = relogio.setTimeout(fechar, deps.prazoDoRecebimentoMs ?? PRAZO_DO_RECEBIMENTO_MS);
  });

  return {
    recebido() {
      if (estado === 'perguntando') pararPrazo();
    },

    confirmar() {
      if (estado !== 'perguntando') return;
      pararPrazo();
      estado = 'liberada';
      // A limpeza nunca segura a saída: falhou ou demorou, a janela fecha e a cópia que sobrar é oferecida na próxima abertura.
      let fechou = false;
      const fecharUmaVez = (): void => {
        if (fechou) return;
        fechou = true;
        fechar();
      };
      prazo = relogio.setTimeout(fecharUmaVez, deps.prazoDaLimpezaMs ?? PRAZO_DA_LIMPEZA_MS);
      void Promise.resolve()
        .then(() => deps.aoConfirmar())
        .catch(() => undefined)
        .finally(fecharUmaVez);
    },

    cancelar() {
      if (estado !== 'perguntando') return;
      pararPrazo();
      estado = 'aberta';
    },

    sessaoEncerrando() {
      pararPrazo();
      estado = 'liberada';
    },
  };
}
