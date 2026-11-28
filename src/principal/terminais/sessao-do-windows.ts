// Congelamento de `terminais.json` na sessão do Windows (R-19.4, D-314). O `query-session-end` congela na hora (o Windows encerra
// os processos do Claude logo depois, e isso não pode mudar o arquivo), mas ele é só a pergunta: se outro programa vetar ou a
// pessoa cancelar o desligamento, o Mimic continua aberto. Sem `session-end` nem `before-quit` em 10 s, descongela; o próximo
// pedido congela de novo. Depois do `session-end` ou do `before-quit`, fica congelado até o fim.

export const PRAZO_PARA_DESCONGELAR_MS = 10_000;

export interface DependenciasDaSessaoDoWindows {
  congelar(): void;
  descongelar(): void;
}

export interface CongelamentoDaSessaoDoWindows {
  /** `query-session-end`. */
  consulta(): void;
  /** `session-end`: a sessão termina mesmo. */
  fim(): void;
  /** `before-quit`: o Mimic está saindo. */
  saindo(): void;
}

export function congelamentoDaSessaoDoWindows(dependencias: DependenciasDaSessaoDoWindows): CongelamentoDaSessaoDoWindows {
  let relogio: ReturnType<typeof setTimeout> | undefined;
  let definitivo = false;
  const parar = (): void => {
    if (relogio !== undefined) clearTimeout(relogio);
    relogio = undefined;
  };
  return {
    consulta() {
      dependencias.congelar();
      if (definitivo) return;
      parar();
      relogio = setTimeout(() => {
        relogio = undefined;
        if (!definitivo) dependencias.descongelar();
      }, PRAZO_PARA_DESCONGELAR_MS);
      relogio.unref?.();
    },
    fim() {
      definitivo = true;
      parar();
      dependencias.congelar();
    },
    saindo() {
      definitivo = true;
      parar();
    },
  };
}
