// Enquadramento das mensagens do protocolo de servidores de linguagem na entrada e saída padrão: `Content-Length: N`, linha
// em branco e N bytes de JSON em UTF-8. O servidor é entrada não confiável (R-15.14): cabeçalho fora do formato, tamanho
// declarado acima do teto e cabeçalho que não termina são erro, e quem usa este módulo encerra o servidor.

/** Maior mensagem aceita de um servidor. Uma resposta maior que isto não é de um servidor que funciona. */
export const TETO_DA_MENSAGEM_DO_SERVIDOR_BYTES = 32 * 1_048_576;
const TETO_DO_CABECALHO_BYTES = 8_192;
const FIM_DO_CABECALHO = Buffer.from('\r\n\r\n', 'ascii');

/** Os bytes de uma mensagem pronta para a entrada padrão do servidor. */
export function enquadrar(mensagem: string): Buffer {
  const corpo = Buffer.from(mensagem, 'utf8');
  return Buffer.concat([Buffer.from(`Content-Length: ${corpo.length}\r\n\r\n`, 'ascii'), corpo]);
}

export interface Desenquadrador {
  /** Recebe um pedaço da saída padrão do servidor; chama `aoMensagem` para cada mensagem completa. */
  receber(pedaco: Buffer): void;
}

export function criarDesenquadrador(aoMensagem: (texto: string) => void, aoErro: (motivo: 'cabecalho' | 'tamanho') => void, tetoBytes = TETO_DA_MENSAGEM_DO_SERVIDOR_BYTES): Desenquadrador {
  let pedacos: Buffer[] = [];
  let acumulado = 0;
  /** Tamanho do corpo esperado; `null` enquanto o cabeçalho não chegou inteiro. */
  let esperado: number | null = null;
  let quebrado = false;

  const juntar = (): Buffer => {
    const tudo = pedacos.length === 1 ? pedacos[0]! : Buffer.concat(pedacos, acumulado);
    pedacos = [tudo];
    return tudo;
  };

  const falhar = (motivo: 'cabecalho' | 'tamanho'): void => {
    quebrado = true;
    pedacos = [];
    acumulado = 0;
    aoErro(motivo);
  };

  return {
    receber(pedaco) {
      if (quebrado) return;
      pedacos.push(pedaco);
      acumulado += pedaco.length;
      for (;;) {
        if (esperado === null) {
          const tudo = juntar();
          const fim = tudo.indexOf(FIM_DO_CABECALHO);
          if (fim < 0) {
            if (acumulado > TETO_DO_CABECALHO_BYTES) falhar('cabecalho');
            return;
          }
          const tamanho = /^content-length: *(\d{1,10})\s*$/im.exec(tudo.subarray(0, fim).toString('ascii'));
          if (!tamanho) return falhar('cabecalho');
          esperado = Number(tamanho[1]);
          if (esperado > tetoBytes) return falhar('tamanho');
          const resto = tudo.subarray(fim + FIM_DO_CABECALHO.length);
          pedacos = resto.length > 0 ? [resto] : [];
          acumulado = resto.length;
        }
        if (acumulado < esperado) return;
        const tudo = juntar();
        const corpo = tudo.subarray(0, esperado).toString('utf8');
        const resto = tudo.subarray(esperado);
        pedacos = resto.length > 0 ? [resto] : [];
        acumulado = resto.length;
        esperado = null;
        aoMensagem(corpo);
        if (quebrado || acumulado === 0) return;
      }
    },
  };
}
