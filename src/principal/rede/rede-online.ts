// F-18 (D-316): se o Windows diz que há rede, para o sino voltar a consultar depois de um `sem-rede`. Não faz pedido nenhum:
// só pergunta ao Electron. Fica aqui porque o `net` do Electron só entra em `src/principal/rede/` (R-16.8, D-086).
import { net } from 'electron';

export function redeOnline(): boolean {
  try {
    return net.isOnline();
  } catch {
    return false;
  }
}
