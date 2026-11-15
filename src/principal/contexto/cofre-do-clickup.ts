// O cofre do token do ClickUp (R-16.6, D-086, D-055): a interface de segredos atrás da qual o token vive. O token é cifrado
// pela proteção de dados do Windows (o armazenamento seguro do Electron, com a chave da conta do Windows) e guardado num
// arquivo próprio só de segredo, junto do nome da conta, para "Conectado como <nome>" não custar um pedido a cada partida.
// O token só sai daqui por `token()`, para o módulo de rede; nenhum canal o devolve, e ele nunca vai a arquivo de dados, log,
// mensagem de erro nem variável de ambiente. A cifra entra por dependência (o `safeStorage` de verdade é ligado no `index.ts`).
import { formatoDeTokenValido, LIMITE_DE_NOME, type EstadoDoClickUp } from '../../compartilhado/contexto/contrato';
import type { ArquivoDeSegredo } from '../dados/arquivo-de-segredo';
import { registrar } from '../log/log';

/** A proteção de dados do Windows, como o Electron a oferece (`safeStorage`). */
export interface Cifra {
  disponivel(): boolean;
  cifrar(texto: string): Buffer;
  decifrar(bytes: Buffer): string;
}

export interface CofreDoClickUp {
  /** Lê o arquivo de segredo, uma vez. Nunca rejeita: arquivo ausente, ilegível ou de outra conta do Windows é "sem token". */
  carregar(): Promise<void>;
  estado(): EstadoDoClickUp;
  /** O token, só para o módulo de rede. `null` sem token e depois de um 401, até o token ser trocado (CA-16.5). */
  token(): string | null;
  /** Guarda (ou troca) o token já validado e o nome da conta. */
  guardar(token: string, conta: string | null): Promise<'guardado' | 'sem-protecao' | 'falha-ao-guardar'>;
  /** Apaga o arquivo de segredo (CA-16.13). Devolve se apagou. */
  remover(): Promise<boolean>;
  /** O ClickUp recusou o token guardado: nenhum pedido sai até ele ser trocado. */
  marcarRecusado(): void;
  aoMudar(ouvinte: (estado: EstadoDoClickUp) => void): () => void;
}

export function criarCofreDoClickUp(arquivo: ArquivoDeSegredo, cifra: Cifra): CofreDoClickUp {
  let token: string | null = null;
  let conta: string | null = null;
  let recusado = false;
  let carregado: Promise<void> | null = null;
  const ouvintes = new Set<(estado: EstadoDoClickUp) => void>();

  const estado = (): EstadoDoClickUp => ({ temToken: token !== null, conta, recusado });
  const avisar = (): void => {
    for (const ouvinte of [...ouvintes]) {
      try {
        ouvinte(estado());
      } catch {
        // Quem ouve não muda o cofre.
      }
    }
  };
  // Só o estado vai ao log, nunca o motivo com texto: a mensagem de erro da cifra poderia trazer pedaço do conteúdo.
  const anotar = (operacao: string, situacao: string): void => registrar({ nivel: 'info', origem: 'segredos', codigo: 'segredos.clickup', dados: { operacao, estado: situacao } });

  const ler = async (): Promise<void> => {
    try {
      const bytes = await arquivo.ler();
      if (bytes === null || !cifra.disponivel()) return;
      const lido = JSON.parse(cifra.decifrar(bytes)) as { token?: unknown; conta?: unknown } | null;
      if (lido === null || typeof lido.token !== 'string' || !formatoDeTokenValido(lido.token)) return anotar('ler', 'invalido');
      token = lido.token;
      conta = typeof lido.conta === 'string' && lido.conta !== '' ? lido.conta.slice(0, LIMITE_DE_NOME) : null;
    } catch {
      // Arquivo cifrado por outra conta do Windows, cortado ou adulterado: vale como não haver token.
      anotar('ler', 'ilegivel');
    }
  };

  return {
    carregar() {
      carregado ??= ler();
      return carregado;
    },
    estado,
    token: () => (recusado ? null : token),
    async guardar(novo, novaConta) {
      if (!cifra.disponivel()) return 'sem-protecao';
      try {
        await arquivo.gravar(cifra.cifrar(JSON.stringify({ token: novo, conta: novaConta })));
      } catch {
        anotar('guardar', 'falhou');
        return 'falha-ao-guardar';
      }
      token = novo;
      conta = novaConta;
      recusado = false;
      anotar('guardar', 'ok');
      avisar();
      return 'guardado';
    },
    async remover() {
      try {
        await arquivo.remover();
      } catch {
        anotar('remover', 'falhou');
        return false;
      }
      token = null;
      conta = null;
      recusado = false;
      anotar('remover', 'ok');
      avisar();
      return true;
    },
    marcarRecusado() {
      if (recusado || token === null) return;
      recusado = true;
      avisar();
    },
    aoMudar(ouvinte) {
      ouvintes.add(ouvinte);
      return () => {
        ouvintes.delete(ouvinte);
      };
    },
  };
}
