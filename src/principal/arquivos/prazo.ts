import { falha, type Resultado } from '../../compartilhado/erros';
import { registrar } from '../log/log';

/** Prazo de toda E/S de pasta de projeto feita pelo principal (D-105). */
export const PRAZO_PADRAO_MS = 2000;

/**
 * Roda `operacao` com um prazo. Estourou: devolve TEMPO_ESGOTADO, aborta o sinal e descarta o que a operação devolver
 * depois (só a duração vai ao log). A chamada presa continua ocupando uma linha do threadpool até o Windows desistir
 * (risco residual aceito, D-105): o prazo libera quem espera, não o sistema.
 */
export function comPrazo<T>(operacao: (sinal: AbortSignal) => Promise<Resultado<T>>, limiteMs: number = PRAZO_PADRAO_MS): Promise<Resultado<T>> {
  const controle = new AbortController();
  const inicio = Date.now();
  return new Promise<Resultado<T>>((resolver, rejeitar) => {
    let encerrado = false;
    const registrarTardio = (): void => registrar({ nivel: 'aviso', origem: 'arquivos', codigo: 'arquivos.resultado_tardio', dados: { duracaoMs: Date.now() - inicio } });
    const relogio = setTimeout(() => {
      encerrado = true;
      controle.abort();
      resolver(falha('TEMPO_ESGOTADO'));
    }, limiteMs);
    operacao(controle.signal).then(
      (resultado) => {
        if (encerrado) return registrarTardio();
        clearTimeout(relogio);
        encerrado = true;
        resolver(resultado);
      },
      (erro: unknown) => {
        if (encerrado) return registrarTardio();
        clearTimeout(relogio);
        encerrado = true;
        rejeitar(erro);
      },
    );
  });
}
