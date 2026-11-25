// D-277: as contas de IA na interface. Uma fonte só para a barra de título e a tela de contas: lê do principal ao abrir,
// de minuto em minuto enquanto alguém mostra, e a cada 2 s enquanto um login está aberto no navegador.
import { useSyncExternalStore } from 'react';
import type { IdDoProvedor, SituacaoDaConta } from '../../compartilhado/contas/contrato';

type Resposta<T> = { ok: true; valor: T } | { ok: false; erro: { codigo: string; mensagem: string } };
export type AlteracaoDaConta = { id: string; acao: 'ativar' | 'entrar' | 'remover' } | { id: string; acao: 'renomear'; apelido: string };

/** O que a fonte usa do principal; o teste troca por uma de mentira. */
export interface PortaDasContas {
  listar(entrada: { forcar: boolean }): Promise<Resposta<{ contas: SituacaoDaConta[] }>>;
  conectar(entrada: { provedor: IdDoProvedor; apelido: string }): Promise<Resposta<{ id: string }>>;
  alterar(entrada: AlteracaoDaConta): Promise<Resposta<null>>;
}

const portaReal = (): PortaDasContas => ({
  listar: (e) => window.mimic.contas.listar(e) as Promise<Resposta<{ contas: SituacaoDaConta[] }>>,
  conectar: (e) => window.mimic.contas.conectar(e) as Promise<Resposta<{ id: string }>>,
  alterar: (e) => window.mimic.contas.alterar(e) as Promise<Resposta<null>>,
});

export const INTERVALO_NORMAL_MS = 60_000;
export const INTERVALO_DO_LOGIN_MS = 2_000;

export interface EstadoDasContas {
  contas: readonly SituacaoDaConta[];
  /** Ainda não chegou a primeira leitura. */
  carregando: boolean;
  /** Uma leitura forçada ("Atualizar") em andamento. */
  atualizando: boolean;
  /** A última falha de uma ação, para a tela mostrar. */
  aviso: string | null;
}

export interface FonteDasContas {
  estado(): EstadoDasContas;
  assinar(ouvir: () => void): () => void;
  atualizar(): Promise<void>;
  conectar(provedor: IdDoProvedor, apelido: string): Promise<boolean>;
  alterar(alteracao: AlteracaoDaConta): Promise<boolean>;
  limparAviso(): void;
}

export function criarFonteDasContas(porta: PortaDasContas, relogio: { definir: typeof setTimeout; limpar: typeof clearTimeout } = { definir: setTimeout, limpar: clearTimeout }): FonteDasContas {
  let atual: EstadoDasContas = { contas: [], carregando: true, atualizando: false, aviso: null };
  const ouvintes = new Set<() => void>();
  let espera: ReturnType<typeof setTimeout> | null = null;

  const mudar = (parcial: Partial<EstadoDasContas>) => {
    atual = { ...atual, ...parcial };
    for (const ouvir of ouvintes) ouvir();
  };

  const agendar = () => {
    if (espera !== null) relogio.limpar(espera);
    espera = null;
    if (ouvintes.size === 0) return;
    const entrando = atual.contas.some((c) => c.estado === 'conectando');
    espera = relogio.definir(() => void ler(false), entrando ? INTERVALO_DO_LOGIN_MS : INTERVALO_NORMAL_MS);
  };

  async function ler(forcar: boolean): Promise<void> {
    try {
      const resposta = await porta.listar({ forcar });
      if (resposta.ok) mudar({ contas: resposta.valor.contas, carregando: false });
      else mudar({ carregando: false, aviso: resposta.erro.mensagem });
    } catch {
      mudar({ carregando: false });
    }
    agendar();
  }

  const depoisDaAcao = async (resposta: Resposta<unknown>): Promise<boolean> => {
    if (!resposta.ok) mudar({ aviso: resposta.erro.mensagem });
    await ler(false);
    return resposta.ok;
  };

  return {
    estado: () => atual,
    assinar(ouvir) {
      ouvintes.add(ouvir);
      if (ouvintes.size === 1) void ler(false);
      return () => {
        ouvintes.delete(ouvir);
        if (ouvintes.size === 0 && espera !== null) {
          relogio.limpar(espera);
          espera = null;
        }
      };
    },
    async atualizar() {
      mudar({ atualizando: true, aviso: null });
      await ler(true);
      mudar({ atualizando: false });
    },
    async conectar(provedor, apelido) {
      mudar({ aviso: null });
      return depoisDaAcao(await porta.conectar({ provedor, apelido }));
    },
    async alterar(alteracao) {
      mudar({ aviso: null });
      return depoisDaAcao(await porta.alterar(alteracao));
    },
    limparAviso: () => mudar({ aviso: null }),
  };
}

let fonte: FonteDasContas | null = null;
const fonteDoApp = (): FonteDasContas => (fonte ??= criarFonteDasContas(portaReal()));

export function usarContas(): EstadoDasContas & { fonte: FonteDasContas } {
  const f = fonteDoApp();
  const estado = useSyncExternalStore(f.assinar, f.estado);
  return { ...estado, fonte: f };
}

/** A hora de agora, refeita a cada 30 s, para "reinicia em" e "lido há" andarem sozinhos. */
export function usarAgora(): number {
  return useSyncExternalStore(assinarRelogio, () => instante);
}

let instante = Date.now();
const ouvintesDoRelogio = new Set<() => void>();
let tique: ReturnType<typeof setInterval> | null = null;
function assinarRelogio(ouvir: () => void): () => void {
  ouvintesDoRelogio.add(ouvir);
  if (tique === null) {
    instante = Date.now();
    tique = setInterval(() => {
      instante = Date.now();
      for (const o of ouvintesDoRelogio) o();
    }, 30_000);
  }
  return () => {
    ouvintesDoRelogio.delete(ouvir);
    if (ouvintesDoRelogio.size === 0 && tique !== null) {
      clearInterval(tique);
      tique = null;
    }
  };
}
