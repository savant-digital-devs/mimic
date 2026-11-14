// Agrupador de pastas sujas (D-144, D-052). Puro, com relógio injetável. A primeira pasta abre a janela; cada pasta nova adia a
// emissão para `janelaMs` depois dela, sem passar de `maximoMs` desde a abertura. Mais pastas que `limite` numa janela viram
// `{ tipo: 'todas' }`. Dois temporizadores dão a regra sem precisar ler a hora: o da janela (reiniciado a cada pasta) e o do teto
// (armado na abertura); o primeiro que disparar emite e desarma o outro.
import { LIMITE_DE_PASTAS_POR_MUDANCA, type MudancaNaArvore } from '../../compartilhado/arvore/contrato';
import type { Relogio } from '../projetos/sonda';

export const JANELA_DO_AGRUPADOR_MS = 150;
export const MAXIMO_DO_AGRUPADOR_MS = 300;

const RELOGIO_REAL: Relogio = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (alca) => clearTimeout(alca as NodeJS.Timeout),
};

export interface OpcoesDoAgrupador {
  janelaMs?: number;
  maximoMs?: number;
  limite?: number;
  emitir(mudanca: MudancaNaArvore): void;
  relogio?: Relogio;
}

export interface Agrupador {
  acrescentar(pastas: Iterable<string>): void;
  /** Emite `{ tipo: 'todas' }` na hora; o que estava na janela fica coberto por ela. */
  todas(): void;
  /** Cancela a janela aberta sem emitir. */
  descartar(): void;
}

export function criarAgrupador(opcoes: OpcoesDoAgrupador): Agrupador {
  const janelaMs = opcoes.janelaMs ?? JANELA_DO_AGRUPADOR_MS;
  const maximoMs = opcoes.maximoMs ?? MAXIMO_DO_AGRUPADOR_MS;
  const limite = opcoes.limite ?? LIMITE_DE_PASTAS_POR_MUDANCA;
  const relogio = opcoes.relogio ?? RELOGIO_REAL;

  let pastas = new Set<string>();
  let transbordou = false;
  let aberta = false;
  let alcaDaJanela: unknown;
  let alcaDoTeto: unknown;

  const fecharJanela = (): void => {
    if (alcaDaJanela !== undefined) relogio.clearTimeout(alcaDaJanela);
    if (alcaDoTeto !== undefined) relogio.clearTimeout(alcaDoTeto);
    alcaDaJanela = undefined;
    alcaDoTeto = undefined;
    aberta = false;
    pastas = new Set();
    transbordou = false;
  };

  const emitirJanela = (): void => {
    const mudanca: MudancaNaArvore = transbordou ? { tipo: 'todas' } : { tipo: 'pastas', pastas: [...pastas] };
    const vazia = !transbordou && pastas.size === 0;
    fecharJanela();
    if (!vazia) opcoes.emitir(mudanca);
  };

  return {
    acrescentar(novas) {
      let chegou = false;
      for (const pasta of novas) {
        chegou = true;
        if (transbordou) continue;
        pastas.add(pasta);
        if (pastas.size > limite) {
          // Acima do teto a janela vira "todas": não guarda mais nada.
          transbordou = true;
          pastas = new Set();
        }
      }
      if (!chegou) return;
      if (!aberta) {
        aberta = true;
        alcaDoTeto = relogio.setTimeout(emitirJanela, maximoMs);
      }
      if (alcaDaJanela !== undefined) relogio.clearTimeout(alcaDaJanela);
      alcaDaJanela = relogio.setTimeout(emitirJanela, janelaMs);
    },
    todas() {
      fecharJanela();
      opcoes.emitir({ tipo: 'todas' });
    },
    descartar() {
      fecharJanela();
    },
  };
}
