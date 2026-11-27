// Armazém das abas de terminal na interface (F-05): as abas de cada projeto aberto (publicadas pelo principal, que é o dono
// da lista e da ordem), a aba ativa de cada projeto e o título que cada programa definiu (que só a página conhece: vem da
// saída do terminal). Guardado pela sessão da página, para os terminais de um projeto em segundo plano continuarem montados
// e o ícone dele mostrar "em execução" (R-01.9). Sem React e sem `window`: a porta é injetada, para testar sem Electron.
import type { CodigoErro, Resultado } from '../../compartilhado/erros';
import { abaAtivaDepoisDe, abaVizinha, tituloDoPrograma, type AbaDeTerminal, type TerminaisDoProjeto } from '../../compartilhado/terminais/aba';

/** A porta por onde o armazém fala com o principal: a mesma forma dos canais `terminais.*` e do evento `terminais.mudou`. */
export interface PortaDosTerminais {
  listar(e: { projetoId: string }): Promise<Resultado<AbaDeTerminal[]>>;
  /** Só o projeto (R-05.15): shell, argumentos, pasta e ambiente são do principal. */
  criar(e: { projetoId: string }): Promise<Resultado<{ terminalId: string }>>;
  fechar(e: { terminalId: string }): Promise<Resultado<null>>;
  reiniciar(e: { terminalId: string }): Promise<Resultado<{ terminalId: string }>>;
  /** Avisa a aba ativa do projeto: o principal a guarda para a próxima abertura (F-19). */
  ativar(e: { terminalId: string }): Promise<Resultado<null>>;
  /** "Retomar sessão do Claude" (R-19.6): o shell da aba abre de novo, retomando; devolve o terminal novo. */
  retomar(e: { terminalId: string }): Promise<Resultado<{ terminalId: string }>>;
  /** "Dispensar" (R-19.7): a faixa da aba some. */
  dispensarFaixa(e: { terminalId: string }): Promise<Resultado<null>>;
  /** Assina `terminais.mudou`; devolve a função que cancela a assinatura. */
  aoMudar(ouvinte: (m: TerminaisDoProjeto) => void): () => void;
}

/** Uma aba como a tela a mostra: a do principal mais o título do programa (texto puro já limpo), se houver. */
export interface AbaNaTela extends AbaDeTerminal {
  titulo: string | null;
}

export interface TerminaisDeUmProjeto {
  abas: readonly AbaNaTela[];
  ativaId: string | null;
}

export interface RetratoDosTerminais {
  porProjeto: ReadonlyMap<string, TerminaisDeUmProjeto>;
  /** O terminal que deve receber o foco assim que estiver na tela (terminal novo ou reiniciado; R-06.9). */
  focoPara: string | null;
}

/** O resultado de uma ação que pode falhar: o id do terminal ou o código do erro (para o `<motivo>` do aviso). */
export type TerminalCriado = { ok: true; terminalId: string } | { ok: false; codigo: CodigoErro };

export interface EstadoDosTerminais {
  /** O retrato atual; o mesmo objeto enquanto nada muda (para `useSyncExternalStore`). */
  obter(): RetratoDosTerminais;
  /** As abas do projeto; sem nenhuma, um retrato vazio fixo. */
  doProjeto(projetoId: string): TerminaisDeUmProjeto;
  assinar(ouvinte: () => void): () => void;
  /** Pede ao principal as abas do projeto, uma vez por projeto; depois valem os eventos. */
  pedir(projetoId: string): void;
  /** O projeto saiu da barra: a memória dele some. */
  esquecer(projetoId: string): void;
  /** Cria um terminal no projeto; ele passa a ser a aba ativa e pede o foco. */
  criar(projetoId: string): Promise<TerminalCriado>;
  /** Fecha a aba: some da tela na hora, e o principal encerra o shell. */
  fechar(terminalId: string): Promise<void>;
  /** "Reiniciar" e "Tentar de novo": o terminal novo entra no lugar do antigo e pede o foco. */
  reiniciar(terminalId: string): Promise<TerminalCriado>;
  /** "Retomar sessão do Claude": como reiniciar, com o shell novo já retomando a sessão guardada da aba. */
  retomar(terminalId: string): Promise<TerminalCriado>;
  /** "Dispensar" a faixa da aba. */
  dispensarFaixa(terminalId: string): void;
  ativar(projetoId: string, terminalId: string): void;
  /** Ativa a aba vizinha (Ctrl+PageDown: 1; Ctrl+PageUp: -1) e devolve o id dela. */
  ativarVizinha(projetoId: string, sentido: 1 | -1): string | null;
  /** O programa definiu o título (R-05.8): entra como texto puro, limpo e cortado; vazio, ou o do próprio shell, volta a "pwsh N". */
  definirTitulo(terminalId: string, titulo: string): void;
  /** Pede o foco para o terminal (quem o mostra chama `focoEntregue` depois de focar). */
  pedirFoco(terminalId: string): void;
  focoEntregue(terminalId: string): void;
}

const VAZIO: TerminaisDeUmProjeto = { abas: [], ativaId: null };

export function criarEstadoDosTerminais(porta: PortaDosTerminais): EstadoDosTerminais {
  let retrato: RetratoDosTerminais = { porProjeto: new Map(), focoPara: null };
  const ouvintes = new Set<() => void>();
  const titulos = new Map<string, string>();
  /** Sobe a cada evento do projeto: a resposta de um `listar` pedido antes de um evento não o sobrescreve. */
  const versoes = new Map<string, number>();
  const pedidos = new Set<string>();
  /**
   * Abas que esta tela mandou fechar (terminal -> projeto): o principal ainda pode publicar uma lista emitida antes de o
   * pedido chegar, e a aba não pode piscar de volta.
   */
  const fechando = new Map<string, string>();
  /** Terminal criado aqui (projeto -> terminal) cujo id chegou antes da lista com ele: vira a aba ativa quando aparecer. */
  const ativarAoChegar = new Map<string, string>();
  /** A última lista do principal, por projeto, sem os filtros da tela (para reaplicar quando um filtro muda). */
  const publicadas = new Map<string, readonly AbaDeTerminal[]>();

  const mudar = (parcial: Partial<RetratoDosTerminais>): void => {
    retrato = { ...retrato, ...parcial };
    for (const ouvinte of [...ouvintes]) ouvinte();
  };

  const projetoDe = (terminalId: string): string | null => {
    for (const [projetoId, { abas }] of retrato.porProjeto) if (abas.some((a) => a.id === terminalId)) return projetoId;
    return null;
  };

  const trocarProjeto = (projetoId: string, novo: TerminaisDeUmProjeto | null, extra: Partial<RetratoDosTerminais> = {}): void => {
    const porProjeto = new Map(retrato.porProjeto);
    const ativaAntes = retrato.porProjeto.get(projetoId)?.ativaId ?? null;
    if (novo === null || novo.abas.length === 0) porProjeto.delete(projetoId);
    else porProjeto.set(projetoId, novo);
    // A aba ativa de cada projeto vai ao principal (F-19); só a mudança, e a falha não atrapalha a tela.
    if (novo !== null && novo.ativaId !== null && novo.ativaId !== ativaAntes) void porta.ativar({ terminalId: novo.ativaId }).catch(() => undefined);
    mudar({ porProjeto, ...extra });
  };

  /** Aplica a lista do principal ao projeto: filtra o que está fechando, junta os títulos e escolhe a aba ativa. */
  const aplicar = (projetoId: string, lista: readonly AbaDeTerminal[]): void => {
    publicadas.set(projetoId, lista);
    // O principal já tirou a aba que esta tela fechou: o filtro dela não é mais preciso.
    for (const [terminalId, dono] of fechando) if (dono === projetoId && !lista.some((a) => a.id === terminalId)) fechando.delete(terminalId);

    const anterior = retrato.porProjeto.get(projetoId) ?? VAZIO;
    const abas: AbaNaTela[] = lista.filter((a) => !fechando.has(a.id)).map((a) => ({ ...a, titulo: titulos.get(a.id) ?? null }));
    const ids = abas.map((a) => a.id);
    for (const antiga of anterior.abas) if (!ids.includes(antiga.id)) titulos.delete(antiga.id);

    const esperado = ativarAoChegar.get(projetoId);
    let ativaId: string | null;
    if (esperado !== undefined && ids.includes(esperado)) {
      ativaId = esperado;
      ativarAoChegar.delete(projetoId);
    } else if (anterior.abas.length === 0 && lista.some((a) => a.ativa)) {
      // O projeto aparece agora na tela (partida, recarga): a aba ativa é a que o principal conhece, a de antes (R-19.5).
      ativaId = abas.find((a) => a.ativa)?.id ?? abaAtivaDepoisDe([], null, ids);
    } else {
      ativaId = abaAtivaDepoisDe(
        anterior.abas.map((a) => a.id),
        anterior.ativaId,
        ids,
      );
    }
    // O foco pedido para um terminal que saiu da lista não fica pendurado (o que ainda vai chegar continua pedido).
    const foco = retrato.focoPara;
    const focoSumiu = foco !== null && anterior.abas.some((a) => a.id === foco) && !ids.includes(foco);
    trocarProjeto(projetoId, { abas, ativaId }, focoSumiu ? { focoPara: null } : {});
  };

  const reaplicar = (projetoId: string): void => aplicar(projetoId, publicadas.get(projetoId) ?? []);

  /** O terminal que esta tela acabou de criar ou reiniciar: vira a aba ativa (já, ou quando a lista o trouxer) e pede o foco. */
  const adotar = (projetoId: string, terminalId: string): void => {
    const atual = retrato.porProjeto.get(projetoId);
    if (atual?.abas.some((a) => a.id === terminalId)) {
      trocarProjeto(projetoId, { ...atual, ativaId: terminalId }, { focoPara: terminalId });
    } else {
      ativarAoChegar.set(projetoId, terminalId);
      mudar({ focoPara: terminalId });
    }
  };

  const ativar = (projetoId: string, terminalId: string): void => {
    const atual = retrato.porProjeto.get(projetoId);
    if (!atual || atual.ativaId === terminalId || !atual.abas.some((a) => a.id === terminalId)) return;
    trocarProjeto(projetoId, { ...atual, ativaId: terminalId });
  };

  /** Criar e reiniciar respondem do mesmo jeito: o id do terminal novo, que esta tela adota. */
  const pedirTerminal = async (projetoId: string, chamada: () => Promise<Resultado<{ terminalId: string }>>): Promise<TerminalCriado> => {
    let resposta: Resultado<{ terminalId: string }>;
    try {
      resposta = await chamada();
    } catch {
      return { ok: false, codigo: 'INESPERADO' };
    }
    if (!resposta.ok) return { ok: false, codigo: resposta.erro.codigo };
    adotar(projetoId, resposta.valor.terminalId);
    return { ok: true, terminalId: resposta.valor.terminalId };
  };

  porta.aoMudar(({ projetoId, terminais }) => {
    versoes.set(projetoId, (versoes.get(projetoId) ?? 0) + 1);
    aplicar(projetoId, terminais);
  });

  return {
    obter: () => retrato,

    doProjeto: (projetoId) => retrato.porProjeto.get(projetoId) ?? VAZIO,

    assinar(ouvinte) {
      ouvintes.add(ouvinte);
      return () => {
        ouvintes.delete(ouvinte);
      };
    },

    pedir(projetoId) {
      if (pedidos.has(projetoId)) return;
      pedidos.add(projetoId);
      const versao = versoes.get(projetoId) ?? 0;
      void porta.listar({ projetoId }).then(
        (resposta) => {
          // Falhou, o projeto foi esquecido ou chegou evento mais novo no caminho: a resposta não vale.
          if (!pedidos.has(projetoId) || (versoes.get(projetoId) ?? 0) !== versao) return;
          if (!resposta.ok) {
            pedidos.delete(projetoId);
            return;
          }
          aplicar(projetoId, resposta.valor);
        },
        () => {
          pedidos.delete(projetoId);
        },
      );
    },

    esquecer(projetoId) {
      pedidos.delete(projetoId);
      versoes.delete(projetoId);
      ativarAoChegar.delete(projetoId);
      publicadas.delete(projetoId);
      for (const [terminalId, dono] of fechando) if (dono === projetoId) fechando.delete(terminalId);
      const atual = retrato.porProjeto.get(projetoId);
      if (!atual) return;
      for (const aba of atual.abas) titulos.delete(aba.id);
      const focoSumiu = atual.abas.some((a) => a.id === retrato.focoPara);
      trocarProjeto(projetoId, null, focoSumiu ? { focoPara: null } : {});
    },

    criar: (projetoId) => pedirTerminal(projetoId, () => porta.criar({ projetoId })),

    async fechar(terminalId) {
      const projetoId = projetoDe(terminalId);
      if (projetoId === null) return;
      // Some da tela na hora (a vizinha vira a ativa); o principal confirma pelo evento.
      fechando.set(terminalId, projetoId);
      reaplicar(projetoId);
      const fechou = await porta.fechar({ terminalId }).then(
        (resposta) => resposta.ok || resposta.erro.codigo === 'NAO_ENCONTRADO',
        () => false,
      );
      if (fechou || !fechando.has(terminalId)) return;
      // O principal não fechou: a aba volta, com o que ele publicou por último.
      fechando.delete(terminalId);
      reaplicar(projetoId);
    },

    async reiniciar(terminalId) {
      const projetoId = projetoDe(terminalId);
      if (projetoId === null) return { ok: false, codigo: 'NAO_ENCONTRADO' };
      return pedirTerminal(projetoId, () => porta.reiniciar({ terminalId }));
    },

    async retomar(terminalId) {
      const projetoId = projetoDe(terminalId);
      if (projetoId === null) return { ok: false, codigo: 'NAO_ENCONTRADO' };
      return pedirTerminal(projetoId, () => porta.retomar({ terminalId }));
    },

    dispensarFaixa(terminalId) {
      void porta.dispensarFaixa({ terminalId }).catch(() => undefined);
    },

    ativar,

    ativarVizinha(projetoId, sentido) {
      const atual = retrato.porProjeto.get(projetoId);
      if (!atual) return null;
      const destino = abaVizinha(
        atual.abas.map((a) => a.id),
        atual.ativaId,
        sentido,
      );
      if (destino !== null) ativar(projetoId, destino);
      return destino;
    },

    definirTitulo(terminalId, titulo) {
      const projetoId = projetoDe(terminalId);
      if (projetoId === null) return;
      const limpo = tituloDoPrograma(titulo);
      if ((titulos.get(terminalId) ?? null) === limpo) return;
      if (limpo === null) titulos.delete(terminalId);
      else titulos.set(terminalId, limpo);
      const atual = retrato.porProjeto.get(projetoId);
      if (!atual) return;
      trocarProjeto(projetoId, { ...atual, abas: atual.abas.map((a) => (a.id === terminalId ? { ...a, titulo: limpo } : a)) });
    },

    pedirFoco(terminalId) {
      if (retrato.focoPara !== terminalId) mudar({ focoPara: terminalId });
    },

    focoEntregue(terminalId) {
      if (retrato.focoPara === terminalId) mudar({ focoPara: null });
    },
  };
}
