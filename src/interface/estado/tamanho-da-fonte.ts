// Tamanho da fonte do editor e do terminal (R-03.4, D-174): de 10 a 24, padrão 13, lido do principal na carga e gravado a
// cada mudança (`configuracoes.ler` e `configuracoes.guardar`). O valor em vigor vai para o token `--tamanho-codigo` pelo
// CSSOM (a política de conteúdo não aceita estilo em linha), que o editor usa; o terminal lê o número daqui, porque o xterm
// recebe o tamanho como opção. Sem React: a porta é injetada.
import { FONTE_MAXIMA, FONTE_MINIMA, FONTE_PADRAO, tamanhoDeFonteValido, type ConfiguracoesDoMimic } from '../../compartilhado/editor/contrato';
import type { ApiMimic } from '../../compartilhado/canais';
import type { Resultado } from '../../compartilhado/erros';

export interface PortaDasConfiguracoes {
  ler(): Promise<Resultado<ConfiguracoesDoMimic>>;
  guardar(e: { tamanhoDaFonte: number }): Promise<Resultado<ConfiguracoesDoMimic>>;
}

export interface TamanhoDaFonte {
  obter(): number;
  assinar(ouvinte: () => void): () => void;
  /** Lê o valor gravado, uma vez; uma mudança feita antes de a leitura voltar vale sobre ela. */
  iniciar(): void;
  /** Ctrl+= (1) e Ctrl+- (-1): um ponto por vez, dentro da faixa. */
  mudar(passo: 1 | -1): void;
  /** O campo das configurações do Mimic (R-08.5): o valor escolhido, trazido para a faixa de 10 a 24. */
  definir(tamanho: number): void;
  /** Ctrl+0: volta ao padrão. */
  restaurar(): void;
}

export function criarTamanhoDaFonte(porta: PortaDasConfiguracoes, aplicar: (px: number) => void): TamanhoDaFonte {
  let valor = FONTE_PADRAO;
  let iniciado = false;
  let mexido = false;
  const ouvintes = new Set<() => void>();

  const definir = (novo: number, gravar: boolean): void => {
    const valido = Math.min(FONTE_MAXIMA, Math.max(FONTE_MINIMA, tamanhoDeFonteValido(novo)));
    if (valido === valor) return;
    valor = valido;
    aplicar(valor);
    for (const ouvinte of [...ouvintes]) ouvinte();
    // A falha de gravação já vira aviso de dados do Mimic no principal (D-174); a tela fica com o valor escolhido.
    if (gravar) void porta.guardar({ tamanhoDaFonte: valor }).catch(() => undefined);
  };

  return {
    obter: () => valor,
    assinar(ouvinte) {
      ouvintes.add(ouvinte);
      return () => {
        ouvintes.delete(ouvinte);
      };
    },
    iniciar() {
      if (iniciado) return;
      iniciado = true;
      void porta.ler().then(
        (resposta) => {
          if (resposta.ok && !mexido) definir(resposta.valor.tamanhoDaFonte, false);
        },
        () => undefined,
      );
    },
    mudar(passo) {
      mexido = true;
      definir(valor + passo, true);
    },
    definir(tamanho) {
      mexido = true;
      definir(tamanho, true);
    },
    restaurar() {
      mexido = true;
      definir(FONTE_PADRAO, true);
    },
  };
}

let unico: TamanhoDaFonte | null = null;

/** O tamanho da fonte da página: um só, ligado a `window.mimic.configuracoes` e ao token `--tamanho-codigo`. */
export function tamanhoDaFonte(api: ApiMimic = window.mimic): TamanhoDaFonte {
  unico ??= criarTamanhoDaFonte({ ler: () => api.configuracoes.ler({}), guardar: (e) => api.configuracoes.guardar(e) }, (px) =>
    document.documentElement.style.setProperty('--tamanho-codigo', `${px}px`),
  );
  return unico;
}
