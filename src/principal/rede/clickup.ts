// O módulo único de rede do Mimic (R-16.8, D-086): o único arquivo do `src/` que importa cliente HTTP (a regra de lint em
// `eslint.config.js` barra qualquer outro). Destino constante no código, só GET, por operações nomeadas — quem chama nunca
// passa endereço, caminho nem cabeçalho. Pela pilha do Node (não a do navegador embutido: sem proxy do sistema, sem cookies),
// sem reutilizar conexão, com o certificado sempre validado e sem seguir redirecionamento (resposta 3xx é erro). Tempo limite
// de 10 s por pedido, teto de 5 MiB por resposta, teto de pedidos por atualização e um limitador único para todos os projetos:
// um pedido por vez e, com o limite do ClickUp atingido (429), nenhum pedido sai antes do tempo indicado.
//
// O token entra só como argumento de `pedir` e só vai ao cabeçalho `Authorization`. Nada do corpo da resposta, do token nem
// do endereço vai para o log: só o nome da operação, o código de estado e a duração.
import { request } from 'node:https';
import { identificadorValido, type MotivoDaTask } from '../../compartilhado/contexto/contrato';
import { registrar } from '../log/log';

/** O destino fixo (R-16.8). Não vem de dado, de configuração nem de variável de ambiente (CA-16.12). */
export const DESTINO_DO_CLICKUP = 'https://api.clickup.com/api/v2/';
const HOST = 'api.clickup.com';
const BASE = '/api/v2/';

export const LIMITE_DO_PEDIDO_MS = 10_000;
export const TETO_DA_RESPOSTA_BYTES = 5 * 1_048_576;
/** R-16.5: teto de pedidos por atualização. */
export const PEDIDOS_POR_ATUALIZACAO = 6;
/** Espera usada quando o ClickUp responde 429 sem dizer até quando, e o teto do que se aceita esperar. */
const ESPERA_PADRAO_S = 60;
const ESPERA_MAXIMA_S = 3_600;

/** As operações que existem. Todas leem; nenhuma leva nome de projeto nem de branch (R-16.8). */
export type PedidoAoClickUp =
  /** A conta dona do token: valida o token e dá o nome mostrado em "Conectado como". */
  | { operacao: 'usuario' }
  /** Os workspaces do token, para o nome do workspace da task. */
  | { operacao: 'workspaces' }
  | { operacao: 'task'; taskId: string }
  /** Uma página de comentários (o ClickUp devolve 25, dos mais recentes); `depoisDe` é o mais antigo já lido. */
  | { operacao: 'comentarios'; taskId: string; depoisDe?: { quando: number; id: string } };

export type RespostaDoClickUp =
  | { tipo: 'ok'; corpo: unknown }
  /** `esperaS` só no motivo `limite`. */
  | { tipo: 'falha'; motivo: MotivoDaTask; esperaS?: number };

/** O orçamento de uma atualização: cada pedido gasta um; zerado, o módulo recusa sem sair para a rede. */
export interface Orcamento {
  restantes: number;
}
export const novoOrcamento = (): Orcamento => ({ restantes: PEDIDOS_POR_ATUALIZACAO });

export interface ClienteDoClickUp {
  pedir(pedido: PedidoAoClickUp, token: string, orcamento: Orcamento): Promise<RespostaDoClickUp>;
  /** Até quando o limite do ClickUp manda esperar (milissegundos), ou `null`. */
  esperandoAte(): number | null;
}

/** O que sai para a rede e o que volta dela, cru. É a borda que um substituto de teste troca (D-086); o real é o de baixo. */
export interface RespostaCrua {
  estado: number;
  cabecalhos: Record<string, string | string[] | undefined>;
  texto: string;
}
export type Transporte = (caminho: string, cabecalhos: Record<string, string>, sinal: AbortSignal) => Promise<RespostaCrua>;

class RespostaGrandeDemais extends Error {}

/** GET em `https://api.clickup.com<caminho>`. O host e a porta são constantes; o caminho vem só de `caminhoDe`. */
const transporteReal: Transporte = (caminho, cabecalhos, sinal) =>
  new Promise<RespostaCrua>((resolver, rejeitar) => {
    const pedido = request(
      {
        protocol: 'https:',
        host: HOST,
        port: 443,
        method: 'GET',
        path: caminho,
        headers: cabecalhos,
        // Sem reutilizar conexão (D-086): cada pedido abre e fecha a sua.
        agent: false,
        // Explícito: vence `NODE_TLS_REJECT_UNAUTHORIZED=0` do ambiente. O certificado é sempre validado.
        rejectUnauthorized: true,
        servername: HOST,
        signal: sinal,
      },
      (resposta) => {
        const pedacos: Buffer[] = [];
        let total = 0;
        resposta.on('data', (pedaco: Buffer) => {
          total += pedaco.length;
          if (total > TETO_DA_RESPOSTA_BYTES) {
            // Corta a conexão no teto: o resto da resposta nem chega a ser lido (CA-16.16: a memória fica dentro do teto).
            pedido.destroy(new RespostaGrandeDemais());
            return;
          }
          pedacos.push(pedaco);
        });
        resposta.on('error', rejeitar);
        resposta.on('end', () => resolver({ estado: resposta.statusCode ?? 0, cabecalhos: resposta.headers, texto: Buffer.concat(pedacos).toString('utf8') }));
      },
    );
    pedido.on('error', rejeitar);
    pedido.end();
  });

/** O caminho da operação. Os únicos valores variáveis são o identificador (lista fechada) e o cursor dos comentários. */
function caminhoDe(pedido: PedidoAoClickUp): string | null {
  switch (pedido.operacao) {
    case 'usuario':
      return `${BASE}user`;
    case 'workspaces':
      return `${BASE}team`;
    case 'task':
      return identificadorValido(pedido.taskId) ? `${BASE}task/${pedido.taskId}?include_subtasks=true&include_markdown_description=true` : null;
    case 'comentarios': {
      if (!identificadorValido(pedido.taskId)) return null;
      const base = `${BASE}task/${pedido.taskId}/comment`;
      if (!pedido.depoisDe) return base;
      const { quando, id } = pedido.depoisDe;
      if (!Number.isSafeInteger(quando) || quando < 0 || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;
      return `${base}?start=${quando}&start_id=${id}`;
    }
  }
}

const primeiro = (valor: string | string[] | undefined): string | undefined => (Array.isArray(valor) ? valor[0] : valor);

/** Quantos segundos esperar depois de um 429: `Retry-After` (segundos) ou `X-RateLimit-Reset` (instante, em segundos). */
function esperaDoLimite(cabecalhos: RespostaCrua['cabecalhos'], agora: number): number {
  const depois = Number(primeiro(cabecalhos['retry-after']));
  if (Number.isFinite(depois) && depois > 0) return Math.min(ESPERA_MAXIMA_S, Math.ceil(depois));
  const volta = Number(primeiro(cabecalhos['x-ratelimit-reset']));
  if (Number.isFinite(volta) && volta > 0) {
    const falta = Math.ceil(volta - agora / 1_000);
    if (falta > 0) return Math.min(ESPERA_MAXIMA_S, falta);
  }
  return ESPERA_PADRAO_S;
}

/**
 * O ClickUp responde 401 também quando o token vale mas não alcança a task (workspace de outro time). Do corpo do erro só se
 * lê o código (`ECODE`), de lista fechada de caracteres: os de "time não autorizado" viram "não encontrada ou sem acesso".
 */
const SEM_ACESSO = new Set(['OAUTH_023', 'OAUTH_026', 'OAUTH_027', 'ACCESS_999']);
function codigoDoErro(texto: string): string | null {
  const achado = /"ECODE"\s*:\s*"([A-Z_]{1,24}\d{0,6})"/.exec(texto.slice(0, 2_000));
  return achado ? achado[1]! : null;
}

export interface OpcoesDoCliente {
  versao: string;
  transporte?: Transporte;
  agora?: () => number;
}

export function criarClienteDoClickUp(opcoes: OpcoesDoCliente): ClienteDoClickUp {
  const transporte = opcoes.transporte ?? transporteReal;
  const agora = opcoes.agora ?? (() => Date.now());
  /** O limitador único (R-16.5): a fila de um pedido por vez e o instante até o qual o ClickUp mandou esperar. */
  let fila: Promise<unknown> = Promise.resolve();
  let bloqueadoAte = 0;

  const falha = (motivo: MotivoDaTask, esperaS?: number): RespostaDoClickUp => (esperaS === undefined ? { tipo: 'falha', motivo } : { tipo: 'falha', motivo, esperaS });

  const pedirAgora = async (pedido: PedidoAoClickUp, token: string, orcamento: Orcamento): Promise<RespostaDoClickUp> => {
    const caminho = caminhoDe(pedido);
    if (caminho === null) return falha('nao-encontrada');
    const falta = Math.ceil((bloqueadoAte - agora()) / 1_000);
    if (falta > 0) return falha('limite', falta);
    if (orcamento.restantes <= 0) {
      registrar({ nivel: 'aviso', origem: 'rede', codigo: 'rede.teto_de_pedidos', dados: { operacao: pedido.operacao } });
      return falha('inesperada');
    }
    orcamento.restantes -= 1;

    const inicio = agora();
    const cancelar = new AbortController();
    let estourou = false;
    const relogio = setTimeout(() => {
      estourou = true;
      cancelar.abort();
    }, LIMITE_DO_PEDIDO_MS);
    const anotar = (estado: string | number): void =>
      registrar({ nivel: 'info', origem: 'rede', codigo: 'rede.pedido', dados: { operacao: pedido.operacao, estado, duracaoMs: agora() - inicio } });
    try {
      // Só os cabeçalhos necessários (R-16.8); o `Host` é posto pelo Node a partir do host constante.
      const resposta = await transporte(caminho, { Authorization: token, Accept: 'application/json', 'User-Agent': `Mimic/${opcoes.versao}` }, cancelar.signal);
      anotar(resposta.estado);
      const { estado } = resposta;
      if (estado === 429) {
        const esperaS = esperaDoLimite(resposta.cabecalhos, agora());
        bloqueadoAte = agora() + esperaS * 1_000;
        return falha('limite', esperaS);
      }
      if (estado === 401 || estado === 403) {
        const semAcesso = estado === 403 || SEM_ACESSO.has(codigoDoErro(resposta.texto) ?? '');
        return falha(semAcesso && (pedido.operacao === 'task' || pedido.operacao === 'comentarios') ? 'nao-encontrada' : 'token-recusado');
      }
      if (estado === 404) return falha('nao-encontrada');
      // Redirecionamento é erro (R-16.8): o Node não o segue, e o endereço de destino nem é lido.
      if (estado < 200 || estado >= 300) return falha('inesperada');
      try {
        return { tipo: 'ok', corpo: JSON.parse(resposta.texto) as unknown };
      } catch {
        return falha('inesperada');
      }
    } catch (erro) {
      if (estourou) {
        anotar('tempo-esgotado');
        return falha('demorou');
      }
      if (erro instanceof RespostaGrandeDemais) {
        anotar('acima-do-teto');
        return falha('inesperada');
      }
      // Só o código do erro de rede (ENOTFOUND, ECONNRESET, erro de certificado), nunca a mensagem.
      const codigo = (erro as { code?: unknown } | null)?.code;
      anotar(typeof codigo === 'string' ? codigo.slice(0, 60) : 'erro');
      return falha('sem-conexao');
    } finally {
      clearTimeout(relogio);
    }
  };

  return {
    pedir(pedido, token, orcamento) {
      const vez = fila.then(() => pedirAgora(pedido, token, orcamento));
      fila = vez.catch(() => undefined);
      return vez;
    },
    esperandoAte: () => (bloqueadoAte > agora() ? bloqueadoAte : null),
  };
}
