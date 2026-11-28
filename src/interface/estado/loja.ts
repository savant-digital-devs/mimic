// Loja única da interface (decisão D-120): o estado que o principal publica (projetos e avisos) mais o que só a tela
// conhece (foco por projeto, seletor aberto). Lida por `useSyncExternalStore` (usar-loja.ts); cada mudança troca o
// retrato inteiro, então o mesmo retrato é o mesmo objeto. Nada fica no armazenamento do navegador (D-049): a fonte da verdade é o
// principal, e a visão e a divisória são aplicadas aqui na hora e gravadas em segundo plano (D-108).
import { motivoDe, type Resultado } from '../../compartilhado/erros';
import { cargaDaInterfaceFalhou, falhaAoAtivarWorkspace } from '../../compartilhado/textos';
import { avisandoFalha } from './avisando-falha';
import type { Aviso, InterfaceDoProjeto, ParcialDaInterface, VisaoDosProjetos } from './contrato';
import { DURACAO_DO_AVISO_MS } from './contrato';
import type { FonteDaLoja } from './fonte';
import { ladoDaRegiao, type Regiao } from './regiao';

export type FocoDoProjeto = { regiao: Regiao; elemento: string | null };

/**
 * O que a tela lembra do foco de um projeto além da região atual (R-06.13): o último elemento de cada região (para voltar a
 * ele ao trocar de visão ou ao passar por F6) e o último lado da área principal que teve o foco (Dividir sem espaço mostra
 * esse lado; desligar Dividir volta à visão dele).
 */
export interface MemoriaDeFoco {
  porRegiao: Readonly<Partial<Record<Regiao, string | null>>>;
  lado: 'editor' | 'terminal' | null;
}

/** A ação de um aviso criado na interface (R-03.5: "Mostrar no Explorer" no aviso do arquivo grande demais). */
export interface AcaoDoAviso {
  rotulo: string;
  executar(): void;
}

/** O aviso como a tela o mostra: o do principal, ou um criado aqui, que pode levar uma ação. */
export type AvisoNaTela = Aviso & { acao?: AcaoDoAviso };

export interface EstadoDaLoja {
  projetos: VisaoDosProjetos;
  avisos: AvisoNaTela[];
  administrador: boolean;
  focoPorProjeto: ReadonlyMap<string, FocoDoProjeto>;
  memoriaDeFoco: ReadonlyMap<string, MemoriaDeFoco>;
  /** O seletor de pasta de "Abrir projeto" está aberto (R-06.10: o botão fica bloqueado). */
  abrindo: boolean;
  /** A primeira leitura do principal terminou (com sucesso ou não). */
  carregado: boolean;
  /**
   * F-17 (R-17.9): o diálogo "Novo workspace" aberto, com a pasta escolhida em "Abrir pasta…" (a escolha, para a procura) ou
   * sem pasta ("+" → "Novo workspace…"). `vez` muda a cada abertura: o diálogo começa do zero.
   */
  novoWorkspace: { escolhaId: string | null; vez: number; pasta: { nome: string } | null } | null;
  /**
   * F-17 (R-17.7): a pergunta "Adicionar a" de uma pasta que vira projeto, com a escolha (no principal) e o nome da pasta.
   * Fica na loja porque "Novo workspace…" passa a mesma pasta para o diálogo "Novo workspace".
   */
  adicionarA: { escolhaId: string; nome: string; vez: number } | null;
  /** F-17 (R-17.10): as configurações do workspace abertas (menu do botão do workspace). */
  configuracoesDoWorkspace: { workspaceId: string; vez: number } | null;
}

export interface Loja {
  obter(): EstadoDaLoja;
  assinar(ouvinte: () => void): () => void;
  /** Liga os eventos e lê o estado atual do principal. Eventos que chegam durante a leitura valem sobre ela. */
  iniciar(): Promise<void>;
  encerrar(): void;
  /** Aplica na hora e grava em segundo plano; se a gravação falhar, volta cada campo que ainda tem o valor desta mudança. */
  mudarInterface(projetoId: string, parcial: ParcialDaInterface): Promise<void>;
  /**
   * Um seletor por vez: chamada durante outra devolve a mesma promessa. Resolve com o projeto aberto (ou ativado, se a pasta
   * já era de um projeto aberto), para o foco ir à árvore dele (R-06.9, D-135); cancelar, recusa e falha resolvem `null`.
   */
  abrirProjeto(): Promise<string | null>;
  /**
   * Pede ao principal para ativar o projeto (clique ou Ctrl+N na barra). Não muda a tela: a troca chega por
   * `projetos.mudou`. Projeto que a tela não conhece não vai ao principal; erro e canal que rejeita não mudam nada.
   */
  ativar(projetoId: string): Promise<void>;
  /**
   * F-17 (R-17.5): pede ao principal para ativar o workspace (clique ou Ctrl+N na coluna). Como `ativar`: a troca chega por
   * `projetos.mudou`; workspace que a tela não conhece não vai ao principal; erro e canal que rejeita não mudam nada.
   */
  ativarWorkspace(workspaceId: string): Promise<void>;
  /** F-17 (R-17.9): "+" → "Novo workspace…": o diálogo sem pasta; com a escolha, a procura nela ("Adicionar pasta…" numa pasta com repositórios). */
  abrirNovoWorkspace(escolhaId?: string | null): void;
  /** O diálogo "Novo workspace" saiu da tela (criou, ou foi descartado). */
  fecharNovoWorkspace(): void;
  /** "Adicionar a" saiu da tela (adicionou, ou foi cancelado). */
  fecharAdicionarA(): void;
  /** "Adicionar a" com "Novo workspace…": o diálogo "Novo workspace" com a mesma pasta (que vira o primeiro projeto dele). */
  trocarAdicionarPorNovoWorkspace(): void;
  /** F-17 (R-17.10): abre as configurações do workspace; workspace que a tela não conhece não abre nada. */
  abrirConfiguracoesDoWorkspace(workspaceId: string): void;
  fecharConfiguracoesDoWorkspace(): void;
  dispensarAviso(id: string): Promise<void>;
  /**
   * Aviso de erro criado aqui (canal que rejeitou, sem resposta do principal): fica até ser dispensado e não vai ao principal.
   * Com `acao`, o aviso ganha um botão que a executa.
   */
  avisarErro(texto: string, acao?: AcaoDoAviso): void;
  /**
   * Aviso de nível "aviso" criado aqui: sai sozinho no prazo e não vai ao principal. Com `acao` (o "Desfazer" das ações em
   * massa dos ícones, R-09.3), o botão a executa uma vez e tira o aviso.
   */
  avisar(texto: string, acao?: AcaoDoAviso): void;
  guardarFoco(projetoId: string, foco: FocoDoProjeto): void;
}

type Campo = keyof InterfaceDoProjeto;

const ID_DO_ERRO_DE_CARGA = 'interface:carga';
const chaveDe = (projetoId: string, campo: Campo): string => `${projetoId}\u0000${campo}`;

export function criarLoja(fonte: FonteDaLoja): Loja {
  let estado: EstadoDaLoja = {
    projetos: { projetos: [], ativoId: null, workspaces: [], workspaceAtivoId: null },
    avisos: [],
    administrador: false,
    focoPorProjeto: new Map(),
    memoriaDeFoco: new Map(),
    abrindo: false,
    carregado: false,
    novoWorkspace: null,
    adicionarA: null,
    configuracoesDoWorkspace: null,
  };
  /** Cada diálogo aberto ganha uma vez nova: ele começa do zero. */
  let vezes = 0;
  const abrirDialogoDoNovoWorkspace = (escolhaId: string | null, pasta: { nome: string } | null = null): void => {
    vezes += 1;
    mudar({ novoWorkspace: { escolhaId, vez: vezes, pasta }, adicionarA: null });
  };
  const ativarWorkspaceNoPrincipal = async (workspaceId: string): Promise<void> => {
    if (!estado.projetos.workspaces.some((w) => w.id === workspaceId)) return;
    // A recusa (a gravação que falhou, CA-17.31) e o canal que falha viram aviso de erro; a coluna continua mostrando o ativo
    // que o principal publicou.
    await avisandoFalha((texto) => avisarErroLocal(texto), () => fonte.ativarWorkspace({ workspaceId }), falhaAoAtivarWorkspace);
  };
  /** O aviso de erro da interface (o mesmo de `avisarErro`). Só é chamado depois de a loja estar montada. */
  const avisarErroLocal = (texto: string, acao?: AcaoDoAviso): void => {
    avisosLocais += 1;
    const id = `interface:erro-${avisosLocais}`;
    locais.add(id);
    acrescentarAviso(acao ? { id, nivel: 'erro', texto, acao } : { id, nivel: 'erro', texto });
  };
  const ouvintes = new Set<() => void>();
  const desligar: Array<() => void> = [];
  const prazos = new Map<string, ReturnType<typeof setTimeout>>();
  const dispensados = new Set<string>();
  /** Quantas vezes `projetos.mudou` chegou: a resposta de `projetos.listar` só vale se nenhum chegou depois do pedido. */
  let mudancasDaVisao = 0;
  /** Versão de cada campo da interface, por projeto, para a falha de uma gravação antiga não desfazer uma mudança nova. */
  const versoes = new Map<string, number>();
  /** Último valor gravado de cada campo (o publicado pelo principal ou o de uma gravação que deu certo), com a versão. */
  const confirmados = new Map<string, { valor: unknown; versao: number }>();
  /** Gravações em andamento por campo, e se a da versão mais nova falhou. */
  const pendentes = new Map<string, number>();
  const maisNovaFalhou = new Set<string>();
  /** Avisos criados aqui (não estão na lista do principal): dispensar não vai ao principal. */
  const locais = new Set<string>();
  let avisosLocais = 0;
  let abertura: Promise<string | null> | null = null;

  const mudar = (parcial: Partial<EstadoDaLoja>): void => {
    estado = { ...estado, ...parcial };
    for (const ouvinte of [...ouvintes]) ouvinte();
  };

  const tirarAviso = (id: string): void => {
    const prazo = prazos.get(id);
    if (prazo !== undefined) clearTimeout(prazo);
    prazos.delete(id);
    if (estado.avisos.some((a) => a.id === id)) mudar({ avisos: estado.avisos.filter((a) => a.id !== id) });
  };

  /** Aviso de nível "aviso" sai sozinho; erro fica até ser dispensado. */
  const contarPrazo = (aviso: Aviso): void => {
    if (aviso.nivel === 'aviso' && !prazos.has(aviso.id)) prazos.set(aviso.id, setTimeout(() => tirarAviso(aviso.id), DURACAO_DO_AVISO_MS));
  };

  const acrescentarAviso = (aviso: AvisoNaTela): void => {
    if (dispensados.has(aviso.id) || estado.avisos.some((a) => a.id === aviso.id)) return;
    contarPrazo(aviso);
    mudar({ avisos: [...estado.avisos, aviso] });
  };

  const trocarInterface = (projetoId: string, troca: (atual: InterfaceDoProjeto) => InterfaceDoProjeto): boolean => {
    const projetos = estado.projetos.projetos;
    const indice = projetos.findIndex((p) => p.id === projetoId);
    const atual = projetos[indice];
    if (!atual) return false;
    const lista = [...projetos];
    lista[indice] = { ...atual, interface: troca(atual.interface) };
    mudar({ projetos: { ...estado.projetos, projetos: lista } });
    return true;
  };

  const interfaceDe = (projetoId: string): InterfaceDoProjeto | undefined => estado.projetos.projetos.find((p) => p.id === projetoId)?.interface;

  /** A visão que o principal publicou: o que ela traz da interface de cada projeto passa a ser o valor confirmado. */
  const receberVisao = (visao: VisaoDosProjetos): void => {
    for (const projeto of visao.projetos) {
      for (const campo of Object.keys(projeto.interface) as Campo[]) {
        const chave = chaveDe(projeto.id, campo);
        if ((pendentes.get(chave) ?? 0) === 0) confirmados.set(chave, { valor: projeto.interface[campo], versao: versoes.get(chave) ?? 0 });
      }
    }
    mudar({ projetos: visao });
  };

  return {
    obter: () => estado,

    assinar(ouvinte) {
      ouvintes.add(ouvinte);
      return () => ouvintes.delete(ouvinte);
    },

    async iniciar() {
      desligar.push(
        fonte.aoMudarProjetos((visao) => {
          mudancasDaVisao++;
          receberVisao(visao);
        }),
        fonte.aoNovoAviso(acrescentarAviso),
      );
      const mudancasAntes = mudancasDaVisao;
      // Cada canal vale por si: um que rejeita ou devolve erro não impede os outros nem a tela (a casca só desenha a tela
      // inicial com `carregado`). Falhou algum, um erro local aparece na pilha, com o motivo do primeiro.
      let motivo: string | null = null;
      const ler = async <T>(chamada: () => Promise<Resultado<T>>): Promise<T | undefined> => {
        try {
          const resultado = await chamada();
          if (resultado.ok) return resultado.valor;
          motivo ??= resultado.erro.codigo === 'CONFLITO_DISCO' ? motivoDe('INESPERADO') : motivoDe(resultado.erro.codigo);
        } catch {
          motivo ??= motivoDe('INESPERADO');
        }
        return undefined;
      };
      try {
        const [projetos, avisos, app] = await Promise.all([ler(() => fonte.listarProjetos()), ler(() => fonte.listarAvisos()), ler(() => fonte.estadoDoApp())]);
        if (projetos && mudancasDaVisao === mudancasAntes) receberVisao(projetos);
        if (app) mudar({ administrador: app.administrador });
        if (avisos) {
          // Os da lista vêm antes dos que chegaram pelo evento durante a leitura (são mais antigos), sem repetir.
          const daLista = avisos.filter((a) => !dispensados.has(a.id));
          const idsDaLista = new Set(daLista.map((a) => a.id));
          const soDoEvento = estado.avisos.filter((a) => !idsDaLista.has(a.id));
          daLista.forEach(contarPrazo);
          mudar({ avisos: [...daLista, ...soDoEvento] });
        }
        if (motivo !== null) {
          locais.add(ID_DO_ERRO_DE_CARGA);
          acrescentarAviso({ id: ID_DO_ERRO_DE_CARGA, nivel: 'erro', texto: cargaDaInterfaceFalhou(motivo) });
        }
      } finally {
        mudar({ carregado: true });
      }
    },

    encerrar() {
      for (const desfazer of desligar.splice(0)) desfazer();
      for (const prazo of prazos.values()) clearTimeout(prazo);
      prazos.clear();
    },

    async mudarInterface(projetoId, parcial) {
      if (!interfaceDe(projetoId)) return;
      const campos = Object.keys(parcial) as Campo[];
      if (campos.length === 0) return;
      const minhas = new Map<Campo, number>();
      for (const campo of campos) {
        const chave = chaveDe(projetoId, campo);
        const versao = (versoes.get(chave) ?? 0) + 1;
        versoes.set(chave, versao);
        minhas.set(campo, versao);
        pendentes.set(chave, (pendentes.get(chave) ?? 0) + 1);
        maisNovaFalhou.delete(chave);
      }
      trocarInterface(projetoId, (atual) => ({ ...atual, ...parcial }));

      // Canal que rejeita conta como falha de gravação.
      const gravou = await fonte.guardarInterface({ projetoId, ...parcial }).then(
        (resultado) => resultado.ok,
        () => false,
      );
      const voltar: Campo[] = [];
      for (const campo of campos) {
        const chave = chaveDe(projetoId, campo);
        const minha = minhas.get(campo)!;
        const restantes = (pendentes.get(chave) ?? 1) - 1;
        pendentes.set(chave, restantes);
        if (gravou) {
          if (minha > (confirmados.get(chave)?.versao ?? 0)) confirmados.set(chave, { valor: parcial[campo], versao: minha });
        } else if (minha === versoes.get(chave)) {
          maisNovaFalhou.add(chave);
        }
        // Quando nada mais está em andamento e a mudança mais nova falhou, a tela volta ao último valor gravado.
        if (restantes === 0 && maisNovaFalhou.has(chave)) {
          maisNovaFalhou.delete(chave);
          voltar.push(campo);
        }
      }
      if (voltar.length === 0) return;
      trocarInterface(projetoId, (atual) => {
        const restaurado = { ...atual };
        for (const campo of voltar) {
          const confirmado = confirmados.get(chaveDe(projetoId, campo));
          if (confirmado) (restaurado as Record<Campo, unknown>)[campo] = confirmado.valor;
        }
        return restaurado;
      });
    },

    abrirProjeto() {
      if (abertura) return abertura;
      mudar({ abrindo: true });
      abertura = (async () => {
        try {
          // O resultado chega à tela por `projetos.mudou`; cancelar, recusa e falha de leitura não mudam nada aqui.
          const resposta = await fonte.abrirProjeto();
          if (!resposta.ok || resposta.valor === null) return null;
          const pasta = resposta.valor;
          // R-17.8, R-17.9: a pasta com repositórios abre o diálogo "Novo workspace", que faz a procura nela.
          if (pasta.tipo === 'procura') abrirDialogoDoNovoWorkspace(pasta.escolhaId);
          // R-17.7: a pasta que vira projeto pergunta "Adicionar a"; sem workspace nenhum, vai direto ao "Novo workspace" com ela.
          else if (pasta.tipo === 'projeto') {
            if (estado.projetos.workspaces.length === 0) abrirDialogoDoNovoWorkspace(pasta.escolhaId, { nome: pasta.nome });
            else {
              vezes += 1;
              mudar({ adicionarA: { escolhaId: pasta.escolhaId, nome: pasta.nome, vez: vezes } });
            }
          }
          // A raiz de um workspace aberto: ele vira o ativo. "Adicionar a <workspace>" com só os novos fica para quando o principal
          // souber acrescentar o resultado de uma procura a um workspace existente (plano 18a, tarefa 14: anotado no relatório).
          else await ativarWorkspaceNoPrincipal(pasta.workspaceId);
          return null;
        } catch {
          // Canal que falha não pode deixar o botão bloqueado para sempre.
          return null;
        } finally {
          abertura = null;
          mudar({ abrindo: false });
        }
      })();
      return abertura;
    },

    async ativar(projetoId) {
      if (!estado.projetos.projetos.some((p) => p.id === projetoId)) return;
      try {
        // NAO_ENCONTRADO aqui é corrida com fechar: a visão nova já está a caminho por `projetos.mudou`.
        await fonte.ativarProjeto({ projetoId });
      } catch {
        // Canal que falha: a barra continua mostrando o ativo que o principal publicou.
      }
    },

    abrirNovoWorkspace(escolhaId = null) {
      abrirDialogoDoNovoWorkspace(escolhaId);
    },

    fecharNovoWorkspace() {
      if (estado.novoWorkspace !== null) mudar({ novoWorkspace: null });
    },

    fecharAdicionarA() {
      if (estado.adicionarA !== null) mudar({ adicionarA: null });
    },

    trocarAdicionarPorNovoWorkspace() {
      const pergunta = estado.adicionarA;
      if (pergunta !== null) abrirDialogoDoNovoWorkspace(pergunta.escolhaId, { nome: pergunta.nome });
    },

    abrirConfiguracoesDoWorkspace(workspaceId) {
      if (!estado.projetos.workspaces.some((w) => w.id === workspaceId)) return;
      vezes += 1;
      mudar({ configuracoesDoWorkspace: { workspaceId, vez: vezes } });
    },

    fecharConfiguracoesDoWorkspace() {
      if (estado.configuracoesDoWorkspace !== null) mudar({ configuracoesDoWorkspace: null });
    },

    ativarWorkspace: ativarWorkspaceNoPrincipal,

    async dispensarAviso(id) {
      dispensados.add(id);
      tirarAviso(id);
      if (locais.has(id)) return;
      try {
        await fonte.dispensarAviso({ id });
      } catch {
        // Já saiu da tela; o principal tira da lista dele na próxima leitura.
      }
    },

    avisarErro(texto, acao) {
      avisarErroLocal(texto, acao);
    },

    avisar(texto, acao) {
      avisosLocais += 1;
      const id = `interface:aviso-${avisosLocais}`;
      locais.add(id);
      // A ação vale uma vez: executada, o aviso sai (senão "Desfazer" ficaria na tela oferecendo desfazer de novo).
      const umaVez = acao && {
        rotulo: acao.rotulo,
        executar: () => {
          tirarAviso(id);
          acao.executar();
        },
      };
      acrescentarAviso(umaVez ? { id, nivel: 'aviso', texto, acao: umaVez } : { id, nivel: 'aviso', texto });
    },

    guardarFoco(projetoId, foco) {
      const memoria = estado.memoriaDeFoco.get(projetoId) ?? { porRegiao: {}, lado: null };
      const lado = ladoDaRegiao(foco.regiao) ?? memoria.lado;
      const mudouMemoria = !(foco.regiao in memoria.porRegiao) || memoria.porRegiao[foco.regiao] !== foco.elemento || lado !== memoria.lado;
      // R-06.9: a barra de projetos não é lugar do projeto; clicar noutro projeto não apaga a região em que este estava.
      const anterior = estado.focoPorProjeto.get(projetoId);
      const mudouRegiao = foco.regiao !== 'barra-de-projetos' && (anterior?.regiao !== foco.regiao || anterior.elemento !== foco.elemento);
      if (!mudouMemoria && !mudouRegiao) return;
      const parcial: Partial<EstadoDaLoja> = {};
      if (mudouMemoria) {
        const mapa = new Map(estado.memoriaDeFoco);
        mapa.set(projetoId, { porRegiao: { ...memoria.porRegiao, [foco.regiao]: foco.elemento }, lado });
        parcial.memoriaDeFoco = mapa;
      }
      if (mudouRegiao) {
        const mapa = new Map(estado.focoPorProjeto);
        mapa.set(projetoId, foco);
        parcial.focoPorProjeto = mapa;
      }
      mudar(parcial);
    },
  };
}
