// Gerente da leitura de git (F-10, D-052): para cada projeto aberto e disponível, guarda o último estado lido, observa a pasta
// do git resolvida (a comum e a do worktree, mesmo fora da raiz do projeto) e relê quando ela muda, agrupando os eventos em
// 200 ms (meta de R-10.3: até 2 s). Uma leitura por projeto por vez: pedido que chega durante uma leitura só marca "ler de
// novo". Sem assinatura (pasta do git em rede, falha ao assinar, pasta sem repositório), relê a cada 5 s, só o projeto ativo.
// Projeto indisponível não é lido. Nada aqui lança para fora; o log leva só estado e contagem, nunca caminho nem nome.
import { relative } from 'node:path';
import { mesmoEstadoDoGit, type EstadoDoGit, type MudancaDoGit } from '../../compartilhado/git/estado';
import type { VisaoDosProjetos } from '../../compartilhado/projetos/visao';
import type { Assinatura, EventoDeDisco, Observador } from '../arquivos/observador';
import { registrar, registrarErro } from '../log/log';
import type { ServicoDeProjetos } from '../projetos/servico';
import type { Relogio } from '../projetos/sonda';
import type { TipoDeUnidade } from '../projetos/tipo-de-unidade';
import type { LeitorDeGit } from './leitor';

/** Janela que junta os eventos de uma mesma operação do git (um commit mexe em vários arquivos) numa leitura só. */
export const JANELA_DO_GIT_MS = 200;
/** Intervalo da releitura do projeto ativo quando não há assinatura da pasta do git. */
export const CONSULTA_DO_GIT_MS = 5_000;
/** Erros do observador depois dos quais o projeto fica só na consulta de 5 s (até fechar e reabrir). */
export const ERROS_ATE_DESISTIR = 3;

/** Na pasta do git, o que não diz nada da branch e muda muito: os objetos e o histórico das referências. */
export const IGNORAR_NA_PASTA_DO_GIT: readonly string[] = ['objects', 'logs'];

/**
 * Arquivos da pasta do git cujo evento não pede releitura: o índice muda a cada `git status` e `git add` de quem trabalha no
 * terminal, e nenhum dos estados de R-10.2 depende dele.
 */
const SEM_RELEITURA = /^(worktrees[\\/][^\\/]+[\\/])?index(\.lock)?$/i;

/** O evento pede releitura? O caminho é comparado relativo à pasta assinada: uma branch chamada `index` continua valendo. */
const pedeReleitura = (pasta: string, caminho: string): boolean => !SEM_RELEITURA.test(relative(pasta, caminho));

const RELOGIO_REAL: Relogio = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (alca) => clearTimeout(alca as NodeJS.Timeout),
};

export interface DependenciasDoGerenteDeGit {
  servico: Pick<ServicoDeProjetos, 'visao' | 'aoMudar' | 'raizDe'>;
  leitor: LeitorDeGit;
  observador: Observador;
  tipoDeUnidade: (chave: string) => Promise<TipoDeUnidade>;
  relogio?: Relogio;
}

export interface GerenteDeGit {
  iniciar(): void;
  /** O último estado lido do projeto; `null` antes da primeira leitura e para projeto que não é lido. */
  estado(projetoId: string): EstadoDoGit | null;
  aoMudar(ouvinte: (m: MudancaDoGit) => void): () => void;
  encerrar(): Promise<void>;
}

interface Acompanhado {
  projetoId: string;
  /** Raiz que está sendo lida; `null` quando parado (projeto indisponível ou em verificação). */
  raiz: string | null;
  estado: EstadoDoGit | null;
  lendo: boolean;
  lerDeNovo: boolean;
  /** Cancela o git da leitura em andamento quando o projeto para. */
  cancelarLeitura: AbortController | null;
  /** Sobe a cada parada e a cada troca de raiz: leitura e assinatura de geração antiga são descartadas. */
  geracao: number;
  /** As pastas do git assinadas (ou tentadas), juntas numa chave, para só reassinar quando mudam. */
  chaveDasPastas: string;
  assinaturas: Assinatura[];
  /** Todas as pastas do git têm assinatura viva: a consulta de 5 s não precisa ler este projeto. */
  observado: boolean;
  janela: unknown;
  erros: number;
}

export function criarGerenteDeGit(deps: DependenciasDoGerenteDeGit): GerenteDeGit {
  const relogio = deps.relogio ?? RELOGIO_REAL;
  const acompanhados = new Map<string, Acompanhado>();
  const ouvintes = new Set<(m: MudancaDoGit) => void>();
  const emAndamento = new Set<Promise<void>>();
  let pararDeOuvir: (() => void) | null = null;
  let consulta: unknown = null;
  let ativoId: string | null = null;
  let iniciado = false;
  let encerrado = false;
  let encerramento: Promise<void> | null = null;

  /** Registra a promessa entre as em andamento: `encerrar` espera por elas (uma assinatura tardia é cancelada antes de sair). */
  const acompanhar = (promessa: Promise<void>): void => {
    emAndamento.add(promessa);
    void promessa.finally(() => emAndamento.delete(promessa));
  };

  const publicar = (a: Acompanhado, estado: EstadoDoGit | null): void => {
    if (mesmoEstadoDoGit(a.estado, estado)) return;
    a.estado = estado;
    if (encerrado) return;
    for (const ouvinte of [...ouvintes]) {
      try {
        ouvinte({ projetoId: a.projetoId, estado });
      } catch (erro) {
        registrarErro('git', 'git.ouvinte', erro);
      }
    }
  };

  const cancelarAssinaturas = async (a: Acompanhado): Promise<void> => {
    const assinaturas = a.assinaturas;
    a.assinaturas = [];
    a.observado = false;
    a.chaveDasPastas = '';
    await Promise.all(assinaturas.map((assinatura) => assinatura.cancelar().catch((erro: unknown) => registrarErro('git', 'git.cancelar', erro))));
  };

  const fecharJanela = (a: Acompanhado): void => {
    if (a.janela !== null) relogio.clearTimeout(a.janela);
    a.janela = null;
  };

  /** Para de ler e de observar o projeto. O estado some da barra (`null`) quando `esquecer`. */
  const parar = (a: Acompanhado): Promise<void> => {
    a.geracao++;
    a.raiz = null;
    a.lerDeNovo = false;
    a.erros = 0;
    a.cancelarLeitura?.abort();
    a.cancelarLeitura = null;
    fecharJanela(a);
    publicar(a, null);
    return cancelarAssinaturas(a);
  };

  const pastasDeProjeto = (): string[] =>
    deps.servico
      .visao()
      .projetos.map((p) => deps.servico.raizDe(p.id, p.pastaId))
      .filter((raiz): raiz is string => raiz !== null);

  /** Pede uma leitura dentro da janela de agrupamento: a primeira mudança abre a janela, as seguintes pegam carona. */
  const lerEmBreve = (a: Acompanhado): void => {
    if (a.janela !== null) return;
    a.janela = relogio.setTimeout(() => {
      a.janela = null;
      ler(a);
    }, JANELA_DO_GIT_MS);
  };

  const aoEventos = (a: Acompanhado, geracao: number, pasta: string, eventos: readonly EventoDeDisco[]): void => {
    if (encerrado || a.geracao !== geracao) return;
    if (eventos.some((evento) => pedeReleitura(pasta, evento.caminho))) lerEmBreve(a);
  };

  const aoErro = (a: Acompanhado, geracao: number): void => {
    if (encerrado || a.geracao !== geracao) return;
    a.erros++;
    registrar({ nivel: 'aviso', origem: 'git', codigo: 'git.observacao', dados: { estado: 'erro', tentativa: a.erros } });
    // O erro (inclusive o estouro do buffer do Windows) pode ter engolido eventos: desfaz as assinaturas e relê. A leitura
    // reassina, a não ser que os erros já tenham passado do limite — aí o projeto fica na consulta de 5 s.
    acompanhar(cancelarAssinaturas(a));
    lerEmBreve(a);
  };

  /** Assina as pastas do git que a leitura devolveu, se mudaram desde a última assinatura. Nunca rejeita. */
  const observar = async (a: Acompanhado, geracao: number, pastas: readonly string[]): Promise<void> => {
    const chave = pastas.map((p) => p.toLowerCase()).join('|');
    // Mesmas pastas da última tentativa: nada a fazer, mesmo que ela tenha falhado (a consulta de 5 s cobre). Só o erro do
    // observador zera a chave, para a leitura seguinte assinar de novo.
    if (chave === a.chaveDasPastas) return;
    await cancelarAssinaturas(a);
    if (encerrado || a.geracao !== geracao) return;
    a.chaveDasPastas = chave;
    if (pastas.length === 0 || a.erros >= ERROS_ATE_DESISTIR) return;
    try {
      const novas: Assinatura[] = [];
      let todas = true;
      for (const pasta of pastas) {
        // D-145: rede não recebe assinatura nativa (o tipo vem do mesmo cache por letra da árvore).
        const tipo = pasta.startsWith('\\\\') ? 'rede' : await deps.tipoDeUnidade(pasta).catch((): TipoDeUnidade => 'desconhecida');
        const resultado =
          tipo === 'rede' || encerrado || a.geracao !== geracao
            ? null
            : await deps.observador.assinar(
                pasta,
                (eventos) => aoEventos(a, geracao, pasta, eventos),
                () => aoErro(a, geracao),
                { ignorar: IGNORAR_NA_PASTA_DO_GIT },
              );
        if (resultado?.ok) novas.push(resultado.valor);
        else todas = false;
      }
      if (encerrado || a.geracao !== geracao || a.chaveDasPastas !== chave) {
        // Assinatura antiga (o projeto fechou, a pasta do git mudou ou o Mimic saiu): não pode sobrar.
        await Promise.all(novas.map((assinatura) => assinatura.cancelar().catch((erro: unknown) => registrarErro('git', 'git.cancelar', erro))));
        return;
      }
      a.assinaturas = novas;
      a.observado = todas;
      if (!todas) registrar({ nivel: 'aviso', origem: 'git', codigo: 'git.observacao', dados: { estado: 'consulta' } });
      // Entre ler e assinar o repositório pode ter mudado: uma leitura a mais fecha a brecha.
      else lerEmBreve(a);
    } catch (erro) {
      registrarErro('git', 'git.observar', erro);
    }
  };

  /** Lê o projeto agora; se já há leitura em andamento, ela relê ao terminar (sem empilhar). Nunca rejeita. */
  const ler = (a: Acompanhado): void => {
    if (encerrado || a.raiz === null) return;
    if (a.lendo) {
      a.lerDeNovo = true;
      return;
    }
    a.lendo = true;
    acompanhar(
      (async () => {
        try {
          do {
            a.lerDeNovo = false;
            const raiz = a.raiz;
            if (encerrado || raiz === null) return;
            const geracao = a.geracao;
            const cancelar = new AbortController();
            a.cancelarLeitura = cancelar;
            const leitura = await deps.leitor.ler(raiz, pastasDeProjeto(), cancelar.signal);
            // Resposta de leitura antiga (o projeto parou ou mudou de raiz enquanto o git rodava) não sobrescreve nada.
            if (encerrado || a.geracao !== geracao) continue;
            a.cancelarLeitura = null;
            publicar(a, leitura.estado);
            await observar(a, geracao, leitura.pastas);
          } while (a.lerDeNovo && !encerrado);
        } catch (erro) {
          registrarErro('git', 'git.ler', erro);
        } finally {
          a.lendo = false;
        }
      })(),
    );
  };

  const sincronizar = (visao: VisaoDosProjetos): void => {
    if (encerrado) return;
    const vistos = new Set<string>();
    for (const projeto of visao.projetos) {
      vistos.add(projeto.id);
      let a = acompanhados.get(projeto.id);
      const raiz = projeto.estado === 'disponivel' ? deps.servico.raizDe(projeto.id, projeto.pastaId) : null;
      if (raiz === null) {
        if (a && a.raiz !== null) acompanhar(parar(a));
        continue;
      }
      if (!a) {
        a = { projetoId: projeto.id, raiz: null, estado: null, lendo: false, lerDeNovo: false, cancelarLeitura: null, geracao: 0, chaveDasPastas: '', assinaturas: [], observado: false, janela: null, erros: 0 };
        acompanhados.set(projeto.id, a);
      }
      if (a.raiz === raiz) continue;
      // Raiz nova (projeto que abriu, voltou a disponível ou foi relocalizado): o que era da antiga sai antes.
      if (a.raiz !== null) acompanhar(parar(a));
      a.raiz = raiz;
      ler(a);
    }
    for (const [id, a] of acompanhados) {
      if (vistos.has(id)) continue;
      acompanhar(parar(a));
      acompanhados.delete(id);
    }
    // O projeto que virou o ativo e não tem assinatura é lido já, sem esperar a próxima volta da consulta.
    if (visao.ativoId !== ativoId) {
      ativoId = visao.ativoId;
      const ativo = ativoId === null ? undefined : acompanhados.get(ativoId);
      if (ativo && !ativo.observado && ativo.estado !== null) ler(ativo);
    }
  };

  const sincronizarSemLancar = (visao: VisaoDosProjetos): void => {
    try {
      sincronizar(visao);
    } catch (erro) {
      registrarErro('git', 'git.sincronizar', erro);
    }
  };

  /** A volta da consulta: relê o projeto ativo se ele não tem assinatura, e arma a próxima. */
  const consultar = (): void => {
    consulta = null;
    if (encerrado) return;
    const ativo = ativoId === null ? undefined : acompanhados.get(ativoId);
    if (ativo && !ativo.observado && ativo.raiz !== null) ler(ativo);
    consulta = relogio.setTimeout(consultar, CONSULTA_DO_GIT_MS);
  };

  /** Para de ouvir o serviço, cancela leituras e assinaturas e espera o que estiver em andamento. Nunca rejeita. */
  const encerrarAgora = async (): Promise<void> => {
    encerrado = true;
    pararDeOuvir?.();
    pararDeOuvir = null;
    if (consulta !== null) relogio.clearTimeout(consulta);
    consulta = null;
    const cancelamentos: Promise<void>[] = [];
    for (const a of acompanhados.values()) {
      a.geracao++;
      a.raiz = null;
      a.cancelarLeitura?.abort();
      a.cancelarLeitura = null;
      fecharJanela(a);
      cancelamentos.push(cancelarAssinaturas(a));
    }
    acompanhados.clear();
    // As leituras e assinaturas em andamento também: uma assinatura que chega depois do encerramento é cancelada dentro de
    // `observar`, e o processo não pode sair antes disso.
    await Promise.allSettled([...cancelamentos, ...emAndamento]);
  };

  return {
    iniciar() {
      if (iniciado || encerrado) return;
      iniciado = true;
      pararDeOuvir = deps.servico.aoMudar(sincronizarSemLancar);
      sincronizarSemLancar(deps.servico.visao());
      consulta = relogio.setTimeout(consultar, CONSULTA_DO_GIT_MS);
    },

    estado(projetoId) {
      return acompanhados.get(projetoId)?.estado ?? null;
    },

    aoMudar(ouvinte) {
      ouvintes.add(ouvinte);
      return () => {
        ouvintes.delete(ouvinte);
      };
    },

    encerrar() {
      encerramento ??= encerrarAgora();
      return encerramento;
    },
  };
}
