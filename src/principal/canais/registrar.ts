// Registro dos canais e dos eventos do contrato (src/compartilhado/canais.ts) no processo principal. Tudo o que vem da
// interface é não confiável: o remetente é conferido, o tamanho é limitado, a entrada passa pelo esquema estrito e a
// resposta passa pelo esquema de saída. O que volta à interface é sempre um `Resultado` com código fixo e mensagem
// padrão: nunca o valor recebido, caminho absoluto nem o texto da exceção. O detalhe vai para o log.
//
// Este módulo não importa o Electron: o IPC, a conferência do remetente, o log e as janelas entram por
// `criarRegistro`, o que deixa tudo testável sem janela e deixa o inventário ser montado fora do Electron.
import type { Canal, Evento, QualquerCanal } from '../../compartilhado/definir';
import { falha, mensagemPadrao, type Resultado } from '../../compartilhado/erros';

/** Para onde o principal manda eventos e portas: o `webContents` de uma janela. */
export interface AlvoDeEvento {
  send(canal: string, dados: unknown): void;
  postMessage(canal: string, dados: unknown, portas: unknown[]): void;
}

/** O que o registro precisa saber do evento de IPC. */
export interface EventoDoIpc {
  readonly sender: AlvoDeEvento;
  /** O quadro que enviou a mensagem; `parent === null` é o quadro de topo da janela. Nulo se o quadro já não existe. */
  readonly senderFrame: { readonly url: string; readonly parent: unknown } | null;
}

export type DadosDeLog = Record<string, string | number | boolean>;

export interface DependenciasDoRegistro {
  ipc: { handle(canal: string, ouvinte: (evento: EventoDoIpc, entrada: unknown) => unknown): void };
  /** Verdadeiro só para o quadro principal da janela do Mimic, servida por app://. */
  remetenteValido(evento: EventoDoIpc): boolean;
  registrarLog(nivel: 'info' | 'erro', evento: string, dados: DadosDeLog): void;
  /** As janelas que recebem os eventos dirigidos a todas. */
  alvosDeEvento(): readonly AlvoDeEvento[];
}

export interface Contexto {
  /** Quem chamou: serve para responder ao remetente (por exemplo, entregar uma porta). */
  readonly remetente: AlvoDeEvento;
}

export interface Emissor<D> {
  paraTodos(dados: D): void;
  para(alvo: AlvoDeEvento, dados: D, portas?: unknown[]): void;
}

export interface Registro {
  registrarCanal<N extends string, E, S>(canal: Canal<N, E, S>, tratar: (entrada: E, contexto: Contexto) => Resultado<S> | Promise<Resultado<S>>): void;
  /** Declara que o principal emite o evento e devolve quem o emite. Os dados são conferidos contra o esquema antes de sair. */
  emissor<N extends string, D, P extends boolean>(evento: Evento<N, D, P>): Emissor<D>;
  canaisRegistrados(): readonly QualquerCanal[];
  eventosDeclarados(): readonly Evento[];
}

const LIMITE_DO_LOG = 300;
const SEM_CAMINHO = /[A-Za-z]:[\\/]|\\\\/;

function cortar(texto: string): string {
  return texto.length > LIMITE_DO_LOG ? `${texto.slice(0, LIMITE_DO_LOG)}…` : texto;
}

export function criarRegistro(dependencias: DependenciasDoRegistro): Registro {
  const canais = new Map<string, QualquerCanal>();
  const eventos = new Map<string, Evento>();

  const log = (nivel: 'info' | 'erro', evento: string, dados: DadosDeLog): void => {
    try {
      dependencias.registrarLog(nivel, evento, dados);
    } catch {
      // O log nunca muda a resposta à interface.
    }
  };

  /** A mensagem de um tratador só passa se não carregar caminho absoluto; senão vale a padrão do código. */
  function mensagemSegura(resultado: Extract<Resultado<unknown>, { ok: false }>): Resultado<never> {
    const { codigo, mensagem } = resultado.erro;
    return falha(codigo, typeof mensagem === 'string' && mensagem !== '' && !SEM_CAMINHO.test(mensagem) ? mensagem.slice(0, 300) : mensagemPadrao(codigo));
  }

  function registrarCanal<N extends string, E, S>(canal: Canal<N, E, S>, tratar: (entrada: E, contexto: Contexto) => Resultado<S> | Promise<Resultado<S>>): void {
    if (canais.has(canal.nome)) throw new Error(`canal "${canal.nome}" já registrado.`);
    canais.set(canal.nome, canal as unknown as QualquerCanal);

    dependencias.ipc.handle(canal.nome, async (evento, bruto) => {
      if (!dependencias.remetenteValido(evento)) {
        log('erro', 'canal.remetente_recusado', { canal: canal.nome });
        return falha('ACESSO_NEGADO', 'Remetente não autorizado.');
      }

      // O limite vale para a mensagem inteira, em bytes UTF-8, antes de qualquer outra coisa.
      let bytes: number;
      try {
        bytes = Buffer.byteLength(JSON.stringify(bruto) ?? '', 'utf8');
      } catch {
        log('erro', 'canal.entrada_invalida', { canal: canal.nome, motivo: 'nao-serializavel' });
        return falha('ENTRADA_INVALIDA');
      }
      if (bytes > canal.limiteBytes) {
        log('erro', 'canal.entrada_invalida', { canal: canal.nome, motivo: 'acima-do-limite', bytes, limite: canal.limiteBytes });
        return falha('ENTRADA_INVALIDA');
      }

      const analise = canal.entrada.safeParse(bruto);
      if (!analise.success) {
        // Só o tipo de cada problema vai ao log: os nomes de campo e os valores são da interface e não são confiáveis.
        const motivos = [...new Set(analise.error.issues.map((problema) => problema.code))].join(',');
        log('erro', 'canal.entrada_invalida', { canal: canal.nome, motivo: cortar(motivos) });
        return falha('ENTRADA_INVALIDA');
      }

      try {
        const resultado = await tratar(analise.data, { remetente: evento.sender });
        if (!resultado.ok) return mensagemSegura(resultado);
        const saida = canal.saida.safeParse(resultado.valor);
        if (!saida.success) {
          log('erro', 'canal.saida_invalida', { canal: canal.nome, motivo: cortar([...new Set(saida.error.issues.map((problema) => problema.code))].join(',')) });
          return falha('INESPERADO');
        }
        return { ok: true, valor: saida.data };
      } catch (erro) {
        const { name, code, message } = (erro ?? {}) as { name?: unknown; code?: unknown; message?: unknown };
        log('erro', 'canal.excecao', {
          canal: canal.nome,
          nome: typeof name === 'string' ? cortar(name) : 'desconhecido',
          codigo: typeof code === 'string' ? cortar(code) : 'sem-codigo',
          mensagem: typeof message === 'string' ? cortar(message) : '',
        });
        return falha('INESPERADO');
      }
    });
  }

  function emissor<N extends string, D, P extends boolean>(evento: Evento<N, D, P>): Emissor<D> {
    eventos.set(evento.nome, evento as unknown as Evento);

    const enviar = (alvo: AlvoDeEvento, dados: D, portas?: unknown[]): void => {
      try {
        if (portas && portas.length > 0) alvo.postMessage(evento.nome, dados, portas);
        else alvo.send(evento.nome, dados);
      } catch (erro) {
        // Janela destruída no meio do envio: as outras ainda recebem.
        log('erro', 'evento.envio_falhou', { evento: evento.nome, nome: erro instanceof Error ? cortar(erro.name) : 'desconhecido' });
      }
    };
    const conferir = (dados: D): boolean => {
      const analise = evento.dados.safeParse(dados);
      if (analise.success) return true;
      log('erro', 'evento.dados_invalidos', { evento: evento.nome, motivo: cortar([...new Set(analise.error.issues.map((problema) => problema.code))].join(',')) });
      return false;
    };

    return {
      paraTodos(dados) {
        if (!conferir(dados)) return;
        for (const alvo of dependencias.alvosDeEvento()) enviar(alvo, dados);
      },
      para(alvo, dados, portas) {
        if (conferir(dados)) enviar(alvo, dados, portas);
      },
    };
  }

  return {
    registrarCanal,
    emissor,
    canaisRegistrados: () => [...canais.values()],
    eventosDeclarados: () => [...eventos.values()],
  };
}
