// Gravar o pendente antes de sair (D-108, CA-D.3). O `before-quit` impede a saída enquanto a gravação corre e pede a saída
// de novo quando ela termina. Outros ouvintes (o supervisor de terminais) também impedem e pedem de novo: um pedido que chega
// durante a gravação precisa continuar impedido, senão o processo sai no meio da escrita e a mudança se perde (D-140).
// A espera tem limite (D-140 (a)): uma escrita presa no disco (pasta de dados num compartilhamento de rede caído, por exemplo)
// não pode segurar o Mimic aberto sem janela e com a trava de instância única. Uma alteração que chega durante a gravação
// (os limites da janela no `close`, por exemplo) só arma o relógio de 500 ms do armazém e se perderia: termina a primeira
// gravação, se ainda há pendente, grava mais uma vez, dentro do mesmo limite (D-140 (b)).
import { registrar } from '../log/log';

/** O que se usa do `app` do Electron (o próprio `app` serve). */
export interface AppQueSai {
  on(evento: 'before-quit', ouvinte: (evento: { preventDefault(): void }) => void): unknown;
  quit(): void;
}

export interface OpcoesDaSaida {
  /** Algum arquivo ainda tem alteração que não foi ao disco. Sem ele, grava uma vez só. */
  temPendente?: () => boolean;
  /** Tempo máximo, somando as gravações, antes de sair mesmo assim. Padrão: 5000 ms. */
  limiteMs?: number;
}

export const LIMITE_DA_SAIDA_MS = 5000;

export function descarregarAoSair(app: AppQueSai, descarregar: () => Promise<void>, opcoes: OpcoesDaSaida = {}): void {
  let gravando = false;
  let gravado = false;
  app.on('before-quit', (evento) => {
    if (gravado) return;
    evento.preventDefault();
    if (gravando) return;
    gravando = true;
    // `gravarComLimite` não rejeita; o `catch` é só para a saída nunca depender disso. A saída é pedida uma vez.
    void gravarComLimite(descarregar, opcoes)
      .catch(() => undefined)
      .finally(() => {
        gravado = true;
        app.quit();
      });
  });
}

/** Grava (e grava de novo se sobrou pendente) até o limite. Resolve sempre: no fim das gravações ou no estouro do limite. */
async function gravarComLimite(descarregar: () => Promise<void>, opcoes: OpcoesDaSaida): Promise<void> {
  const limiteMs = opcoes.limiteMs ?? LIMITE_DA_SAIDA_MS;
  let relogio: NodeJS.Timeout | undefined;
  const estouro = new Promise<'estourou'>((resolver) => {
    relogio = setTimeout(() => resolver('estourou'), limiteMs);
    // O relógio não segura o processo: se tudo mais terminar, ele não impede a saída.
    relogio.unref?.();
  });
  const gravar = async (): Promise<'gravou'> => {
    // A falha de gravação já foi avisada pelo armazém (aoFalharGravacao): não segura o Mimic aberto.
    try {
      await descarregar().catch(() => undefined);
    } finally {
      // Mudança chegada durante a gravação (ou gravação que falhou): mais uma, só uma, dentro do mesmo limite.
      if (temPendenteSeguro(opcoes)) await descarregar().catch(() => undefined);
    }
    return 'gravou';
  };
  try {
    const resultado = await Promise.race([gravar(), estouro]);
    if (resultado === 'estourou') avisarSaidaSemGravar(limiteMs);
  } finally {
    clearTimeout(relogio);
  }
}

function temPendenteSeguro(opcoes: OpcoesDaSaida): boolean {
  try {
    return opcoes.temPendente?.() === true;
  } catch {
    return false;
  }
}

function avisarSaidaSemGravar(limiteMs: number): void {
  try {
    registrar({ nivel: 'erro', origem: 'dados', codigo: 'dados.saida_sem_gravar', dados: { duracaoMs: limiteMs } });
  } catch {
    // Falha de log nunca segura a saída.
  }
}
