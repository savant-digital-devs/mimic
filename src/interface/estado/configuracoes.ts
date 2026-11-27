// Configurações do Mimic na interface (R-08.5, F-09): o salvamento automático e os ícones por tipo. Lidas do principal na
// carga e gravadas a cada mudança (`configuracoes.ler` e `configuracoes.guardar`); valem na hora para quem assina (o
// salvamento automático, a árvore e as abas). O tamanho da fonte fica em `tamanho-da-fonte.ts`, pelo mesmo canal. A falha de
// gravação vira aviso de dados do Mimic no principal (F-01); a tela fica com o valor escolhido. Sem React: a porta é injetada.
import type { ApiMimic } from '../../compartilhado/canais';
import type { ConfiguracoesDoMimic, IconesEscolhidos } from '../../compartilhado/editor/contrato';
import type { Resultado } from '../../compartilhado/erros';

export interface PortaDasConfiguracoesDoMimic {
  ler(): Promise<Resultado<ConfiguracoesDoMimic>>;
  guardar(e: { salvamentoAutomatico?: boolean; continuar?: boolean; icones?: IconesEscolhidos }): Promise<Resultado<ConfiguracoesDoMimic>>;
}

export interface RetratoDasConfiguracoes {
  /** D-020: ligado por padrão. Antes de a leitura voltar vale desligado, para nada ser gravado contra a escolha da pessoa. */
  salvamentoAutomatico: boolean;
  /** R-19.8: "Continuar de onde parei", ligado por padrão (antes de a leitura voltar, vale ligado só para não piscar). */
  continuar: boolean;
  /** Só o que difere do padrão (R-09.4). */
  icones: IconesEscolhidos;
  carregado: boolean;
}

export interface ConfiguracoesDaInterface {
  obter(): RetratoDasConfiguracoes;
  assinar(ouvinte: () => void): () => void;
  /** Lê o que está gravado, uma vez; o que a pessoa mudou antes de a leitura voltar vale sobre ela. */
  iniciar(): void;
  mudarSalvamentoAutomatico(ligado: boolean): void;
  mudarContinuar(ligado: boolean): void;
  /** Troca o mapa inteiro de ícones (uma linha, uma ação em massa ou o "Desfazer"). */
  mudarIcones(icones: IconesEscolhidos): void;
}

export function criarConfiguracoes(porta: PortaDasConfiguracoesDoMimic): ConfiguracoesDaInterface {
  let retrato: RetratoDasConfiguracoes = { salvamentoAutomatico: false, continuar: true, icones: {}, carregado: false };
  let iniciado = false;
  const mexidos = new Set<'salvamentoAutomatico' | 'continuar' | 'icones'>();
  const ouvintes = new Set<() => void>();

  const mudar = (parcial: Partial<RetratoDasConfiguracoes>): void => {
    retrato = { ...retrato, ...parcial };
    for (const ouvinte of [...ouvintes]) ouvinte();
  };

  return {
    obter: () => retrato,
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
          // Não deu para ler: vale o padrão da D-020 (o principal já avisou o que houve com o arquivo).
          const lido = resposta.ok ? resposta.valor : { salvamentoAutomatico: true, continuar: true, icones: {} };
          mudar({
            carregado: true,
            ...(mexidos.has('salvamentoAutomatico') ? {} : { salvamentoAutomatico: lido.salvamentoAutomatico }),
            ...(mexidos.has('continuar') ? {} : { continuar: lido.continuar }),
            ...(mexidos.has('icones') ? {} : { icones: lido.icones }),
          });
        },
        () => mudar({ carregado: true, ...(mexidos.has('salvamentoAutomatico') ? {} : { salvamentoAutomatico: true }) }),
      );
    },
    mudarSalvamentoAutomatico(ligado) {
      mexidos.add('salvamentoAutomatico');
      if (retrato.salvamentoAutomatico === ligado) return;
      mudar({ salvamentoAutomatico: ligado });
      void porta.guardar({ salvamentoAutomatico: ligado }).catch(() => undefined);
    },
    mudarContinuar(ligado) {
      mexidos.add('continuar');
      if (retrato.continuar === ligado) return;
      mudar({ continuar: ligado });
      void porta.guardar({ continuar: ligado }).catch(() => undefined);
    },
    mudarIcones(icones) {
      mexidos.add('icones');
      mudar({ icones });
      void porta.guardar({ icones }).catch(() => undefined);
    },
  };
}

let unico: ConfiguracoesDaInterface | null = null;

/** As configurações da página: um só armazém, ligado a `window.mimic.configuracoes`. */
export function configuracoesDoMimic(api: ApiMimic = window.mimic): ConfiguracoesDaInterface {
  unico ??= criarConfiguracoes({ ler: () => api.configuracoes.ler({}), guardar: (e) => api.configuracoes.guardar(e) });
  return unico;
}
