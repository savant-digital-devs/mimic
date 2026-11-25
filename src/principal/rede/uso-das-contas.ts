// D-277: a segunda saída de rede do Mimic, além do ClickUp (R-16.8 estendida pela D-277). Só lê os limites de uso de uma
// conta de IA da própria pessoa, no mesmo endereço que o Claude Code (`/usage`) e o Codex (`/status`) usam. Destinos
// constantes no código, só GET, sem seguir redirecionamento, certificado sempre validado, sem reutilizar conexão, tempo
// limite de 10 s e teto de 1 MiB por resposta. O token entra só como argumento e só vai ao cabeçalho `Authorization`. Nada
// do corpo, do token nem do endereço vai para o log.
import { request } from 'node:https';
import type { IdDoProvedor } from '../../compartilhado/contas/contrato';
import { registrar } from '../log/log';

export const LIMITE_DO_PEDIDO_DE_USO_MS = 10_000;
export const TETO_DA_RESPOSTA_DE_USO = 1_048_576;

/** Os destinos fixos. Não vêm de dado, de configuração nem de variável de ambiente. */
export const DESTINOS_DE_USO: Readonly<Record<IdDoProvedor, { host: string; caminho: string }>> = {
  claude: { host: 'api.anthropic.com', caminho: '/api/oauth/usage' },
  codex: { host: 'chatgpt.com', caminho: '/backend-api/wham/usage' },
};

export interface PedidoDeUso {
  provedor: IdDoProvedor;
  token: string;
  /** O id da conta no ChatGPT (só Codex). */
  contaDoProvedor: string | null;
}

export type RespostaDeUso =
  | { tipo: 'ok'; corpo: unknown }
  /** 401 ou 403: o login guardado não vale mais. */
  | { tipo: 'recusado' }
  /** Sem rede, tempo esgotado, resposta fora do esperado. */
  | { tipo: 'sem-resposta' };

export interface RespostaCrua {
  estado: number;
  texto: string;
}
export type TransporteDeUso = (host: string, caminho: string, cabecalhos: Record<string, string>, sinal: AbortSignal) => Promise<RespostaCrua>;

class RespostaGrandeDemais extends Error {}

const transporteReal: TransporteDeUso = (host, caminho, cabecalhos, sinal) =>
  new Promise<RespostaCrua>((resolver, rejeitar) => {
    const pedido = request(
      { protocol: 'https:', host, port: 443, method: 'GET', path: caminho, headers: cabecalhos, agent: false, rejectUnauthorized: true, servername: host, signal: sinal },
      (resposta) => {
        const pedacos: Buffer[] = [];
        let total = 0;
        resposta.on('data', (pedaco: Buffer) => {
          total += pedaco.length;
          if (total > TETO_DA_RESPOSTA_DE_USO) {
            pedido.destroy(new RespostaGrandeDemais());
            return;
          }
          pedacos.push(pedaco);
        });
        resposta.on('error', rejeitar);
        resposta.on('end', () => resolver({ estado: resposta.statusCode ?? 0, texto: Buffer.concat(pedacos).toString('utf8') }));
      },
    );
    pedido.on('error', rejeitar);
    pedido.end();
  });

/** Os cabeçalhos de cada provedor: os mesmos que o próprio programa manda. */
export function cabecalhosDeUso(pedido: PedidoDeUso): Record<string, string> {
  const comuns = { Authorization: `Bearer ${pedido.token}`, Accept: 'application/json', 'User-Agent': 'Mimic' };
  if (pedido.provedor === 'claude') return { ...comuns, 'anthropic-beta': 'oauth-2025-04-20' };
  return pedido.contaDoProvedor === null ? comuns : { ...comuns, 'ChatGPT-Account-Id': pedido.contaDoProvedor };
}

export type PedirUso = (pedido: PedidoDeUso) => Promise<RespostaDeUso>;

export function criarPedidoDeUso(transporte: TransporteDeUso = transporteReal): PedirUso {
  return async (pedido) => {
    const destino = DESTINOS_DE_USO[pedido.provedor];
    const controle = new AbortController();
    const relogio = setTimeout(() => controle.abort(), LIMITE_DO_PEDIDO_DE_USO_MS);
    const inicio = Date.now();
    try {
      const resposta = await transporte(destino.host, destino.caminho, cabecalhosDeUso(pedido), controle.signal);
      registrar({ nivel: 'info', origem: 'contas', codigo: 'contas.uso_lido', dados: { operacao: pedido.provedor, estado: resposta.estado, duracaoMs: Date.now() - inicio } });
      if (resposta.estado === 401 || resposta.estado === 403) return { tipo: 'recusado' };
      if (resposta.estado !== 200) return { tipo: 'sem-resposta' };
      return { tipo: 'ok', corpo: JSON.parse(resposta.texto) as unknown };
    } catch {
      registrar({ nivel: 'aviso', origem: 'contas', codigo: 'contas.uso_sem_resposta', dados: { operacao: pedido.provedor } });
      return { tipo: 'sem-resposta' };
    } finally {
      clearTimeout(relogio);
    }
  };
}
