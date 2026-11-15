// Um processo de servidor de linguagem e a conversa com ele (R-15.4, R-15.7): iniciado por caminho absoluto, sem shell, com
// pasta de trabalho neutra e ambiente limpo, falando só por entrada e saída padrão. A saída de erro do servidor é descartada
// (R-15.10: nada dela vai para o log do Mimic). Este módulo não decide quando reiniciar: só sobe o processo, casa pedidos com
// respostas, entrega avisos e pedidos do servidor a quem o criou e encerra a árvore (`taskkill /T /F`, como o executor do git).
import { execFile, spawn } from 'node:child_process';
import { join } from 'node:path';
import type { Readable, Writable } from 'node:stream';
import { PRAZO_DE_ENCERRAMENTO_MS } from '../../compartilhado/linguagem/contrato';
import { criarDesenquadrador, enquadrar } from './enquadramento';

/** Códigos de erro do protocolo que o Mimic usa. */
export const ERRO_METODO_INEXISTENTE = -32601;
export const ERRO_INTERNO = -32603;
export const ERRO_PEDIDO_CANCELADO = -32800;

/** Falha de um pedido: `tempo` (estourou o prazo), `cancelado` (o sinal foi abortado), `encerrado` (o processo saiu) ou `servidor` (ele respondeu erro). */
export class FalhaDoPedido extends Error {
  constructor(
    readonly tipo: 'tempo' | 'cancelado' | 'encerrado' | 'servidor',
    readonly codigo: number = ERRO_INTERNO,
  ) {
    super(tipo);
  }
}

export interface ComandoDoServidor {
  /** Caminho absoluto do executável. */
  executavel: string;
  args: readonly string[];
  /** Pasta de trabalho: neutra, do Mimic; nunca a de um projeto. */
  pasta: string;
  ambiente: Record<string, string>;
}

/** O processo como este módulo o usa; os testes trocam esta borda por uma de mentira. */
export interface FilhoDoServidor {
  pid?: number | undefined;
  stdin: Writable | null;
  stdout: Readable | null;
  kill(): boolean;
  on(evento: 'exit', ouvinte: (codigo: number | null) => void): unknown;
  on(evento: 'error', ouvinte: (erro: Error) => void): unknown;
}

export interface BordasDoProcesso {
  subir(comando: ComandoDoServidor): FilhoDoServidor;
  /** Encerra a árvore do processo à força. */
  matar(filho: FilhoDoServidor): void;
}

export const BORDAS_DE_VERDADE: BordasDoProcesso = {
  // A saída de erro é ignorada na origem: não há como ela chegar ao log.
  subir: (comando) => spawn(comando.executavel, [...comando.args], { cwd: comando.pasta, env: comando.ambiente, shell: false, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] }),
  matar: (filho) => {
    if (filho.pid === undefined) return;
    const taskkill = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'taskkill.exe');
    execFile(taskkill, ['/PID', String(filho.pid), '/T', '/F'], { shell: false, windowsHide: true, timeout: PRAZO_DE_ENCERRAMENTO_MS }, (erro) => {
      if (erro) filho.kill();
    });
  },
};

export interface OuvintesDoProcesso {
  /** Aviso (mensagem sem id) do servidor. */
  aoAviso(metodo: string, params: unknown): void;
  /** Pedido do servidor: o que voltar é a resposta; lançar `FalhaDoPedido` responde erro com o código dela. */
  aoPedido(metodo: string, params: unknown): unknown;
  /** O processo saiu. `pedida`: foi `encerrar` ou `matar` quem o tirou. */
  aoSair(pedida: boolean): void;
}

export interface ProcessoDeServidor {
  readonly pid: number | undefined;
  /** Pedido ao servidor; rejeita com `FalhaDoPedido`. Abortar o sinal manda `$/cancelRequest`. */
  pedir(metodo: string, params: unknown, opcoes: { prazoMs: number; sinal?: AbortSignal }): Promise<unknown>;
  avisar(metodo: string, params: unknown): void;
  /** `shutdown` e `exit`; se o processo não sair em 3 segundos, é encerrado à força (R-15.7). Resolve quando ele saiu. */
  encerrar(): Promise<void>;
  /** Encerra a árvore à força, sem conversa. */
  matar(): void;
}

interface Pendente {
  resolver(valor: unknown): void;
  rejeitar(erro: FalhaDoPedido): void;
  limpar(): void;
}

export function iniciarProcesso(comando: ComandoDoServidor, ouvintes: OuvintesDoProcesso, bordas: BordasDoProcesso = BORDAS_DE_VERDADE): ProcessoDeServidor {
  const filho = bordas.subir(comando);
  const pendentes = new Map<number, Pendente>();
  let proximoId = 0;
  let saiu = false;
  let pedida = false;
  let aoSairDeVez: (() => void) | undefined;
  const fim = new Promise<void>((resolver) => {
    aoSairDeVez = resolver;
  });

  const escrever = (mensagem: object): void => {
    if (saiu || !filho.stdin || filho.stdin.destroyed) return;
    try {
      filho.stdin.write(enquadrar(JSON.stringify(mensagem)));
    } catch {
      // A entrada do servidor fechou no meio: a saída dele vem em seguida e resolve o resto.
    }
  };

  const terminar = (): void => {
    if (saiu) return;
    saiu = true;
    for (const pendente of [...pendentes.values()]) pendente.rejeitar(new FalhaDoPedido('encerrado'));
    pendentes.clear();
    aoSairDeVez?.();
    ouvintes.aoSair(pedida);
  };

  const matar = (): void => {
    pedida = true;
    if (!saiu) bordas.matar(filho);
  };

  const responder = (id: unknown, corpo: { result: unknown } | { error: { code: number; message: string } }): void => escrever({ jsonrpc: '2.0', id, ...corpo });

  const receber = (texto: string): void => {
    let mensagem: { id?: unknown; method?: unknown; params?: unknown; result?: unknown; error?: { code?: unknown } };
    try {
      mensagem = JSON.parse(texto) as typeof mensagem;
    } catch {
      // Servidor que manda o que não é JSON não é um servidor que funciona.
      return matar();
    }
    if (mensagem === null || typeof mensagem !== 'object') return;
    if (typeof mensagem.method === 'string') {
      if (mensagem.id === undefined || mensagem.id === null) {
        try {
          ouvintes.aoAviso(mensagem.method, mensagem.params);
        } catch {
          // Um aviso que o intermediário não soube tratar não derruba a conversa.
        }
        return;
      }
      const id = mensagem.id;
      void Promise.resolve()
        .then(() => ouvintes.aoPedido(mensagem.method as string, mensagem.params))
        .then(
          (resultado) => responder(id, { result: resultado ?? null }),
          (erro: unknown) => responder(id, { error: { code: erro instanceof FalhaDoPedido ? erro.codigo : ERRO_INTERNO, message: 'recusado' } }),
        );
      return;
    }
    if (typeof mensagem.id !== 'number') return;
    const pendente = pendentes.get(mensagem.id);
    if (!pendente) return;
    pendentes.delete(mensagem.id);
    pendente.limpar();
    if (mensagem.error) pendente.rejeitar(new FalhaDoPedido('servidor', typeof mensagem.error.code === 'number' ? mensagem.error.code : ERRO_INTERNO));
    else pendente.resolver(mensagem.result ?? null);
  };

  // Enquadramento quebrado (cabeçalho inválido, mensagem acima do teto): o servidor é encerrado.
  const desenquadrador = criarDesenquadrador(receber, () => matar());
  filho.stdout?.on('data', (pedaco: Buffer) => desenquadrador.receber(pedaco));
  filho.stdin?.on('error', () => undefined);
  filho.on('exit', terminar);
  // Não subiu (executável sumiu, acesso negado): conta como saída.
  filho.on('error', terminar);

  return {
    pid: filho.pid,

    pedir(metodo, params, { prazoMs, sinal }) {
      if (saiu) return Promise.reject(new FalhaDoPedido('encerrado'));
      if (sinal?.aborted) return Promise.reject(new FalhaDoPedido('cancelado', ERRO_PEDIDO_CANCELADO));
      const id = ++proximoId;
      return new Promise<unknown>((resolver, rejeitar) => {
        const desistir = (falha: FalhaDoPedido): void => {
          if (!pendentes.delete(id)) return;
          limpar();
          // O servidor é avisado para parar de trabalhar no que ninguém mais espera.
          escrever({ jsonrpc: '2.0', method: '$/cancelRequest', params: { id } });
          rejeitar(falha);
        };
        const aoAbortar = (): void => desistir(new FalhaDoPedido('cancelado', ERRO_PEDIDO_CANCELADO));
        const relogio = setTimeout(() => desistir(new FalhaDoPedido('tempo')), prazoMs);
        const limpar = (): void => {
          clearTimeout(relogio);
          sinal?.removeEventListener('abort', aoAbortar);
        };
        sinal?.addEventListener('abort', aoAbortar, { once: true });
        pendentes.set(id, { resolver, rejeitar, limpar });
        escrever({ jsonrpc: '2.0', id, method: metodo, params });
      });
    },

    avisar: (metodo, params) => escrever({ jsonrpc: '2.0', method: metodo, params }),

    async encerrar() {
      if (saiu) return;
      pedida = true;
      const limite = setTimeout(matar, PRAZO_DE_ENCERRAMENTO_MS);
      try {
        await this.pedir('shutdown', null, { prazoMs: PRAZO_DE_ENCERRAMENTO_MS }).catch(() => undefined);
        escrever({ jsonrpc: '2.0', method: 'exit' });
        // Fechar a entrada também faz sair o servidor que ignora o `exit`.
        filho.stdin?.end();
        // O teto cobre o caso de nem o encerramento à força dar notícia: quem espera não fica preso na saída do Mimic.
        await Promise.race([fim, new Promise<void>((resolver) => setTimeout(resolver, PRAZO_DE_ENCERRAMENTO_MS * 2).unref())]);
      } finally {
        clearTimeout(limite);
      }
    },

    matar,
  };
}
