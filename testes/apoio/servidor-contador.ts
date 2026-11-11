import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

export interface ServidorContador {
  /** Endereço local (127.0.0.1) do servidor; nenhum teste sai para a internet. */
  url: string;
  /** Quantos pedidos HTTP chegaram ao servidor até agora. */
  pedidos(): number;
  fechar(): Promise<void>;
}

/** Servidor HTTP local, fora dos processos do Mimic, que só conta os pedidos que recebe. */
export async function servidorContador(): Promise<ServidorContador> {
  let total = 0;
  const servidor = createServer((_requisicao, resposta) => {
    total += 1;
    resposta.end('ok');
  });
  await new Promise<void>((pronto) => servidor.listen(0, '127.0.0.1', pronto));
  const { port } = servidor.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}/destino`,
    pedidos: () => total,
    async fechar() {
      servidor.closeAllConnections();
      await new Promise<void>((pronto, falhou) => servidor.close((erro) => (erro ? falhou(erro) : pronto())));
    },
  };
}
