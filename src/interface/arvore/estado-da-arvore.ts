// Armazém da árvore por projeto, só na sessão (D-149): pastas abertas, leituras, seleção, rolagem e estado da observação.
// Fica fora de `loja.ts` para que abrir uma pasta não troque o retrato da casca. Lido por `useSyncExternalStore`: o retrato
// de um projeto só troca de identidade quando ele muda, e `abertas` e `leituras` só quando a árvore muda (as linhas são
// refeitas só nesse caso, `linhas.ts`). Puro sobre a `PortaDaArvore`: nada de `window.mimic` aqui (a ligação é da tela).
//
// Regras de leitura: só o projeto ativo lê, fora o que `entrar` dispara; uma leitura por pasta por vez, e pedido durante
// a leitura vira uma única leitura a mais no fim; resposta de leitura que não é mais a corrente (pasta fechada, renomeada,
// projeto esquecido ou trocado de pasta) é descartada. Durante a releitura a listagem anterior continua na tela.
import {
  INTERVALO_DA_CONSULTA_MS,
  LIMITE_DE_PASTAS_POR_CONSULTA,
  type EstadoDaObservacao,
  type ListagemDaPasta,
  type MudancaDoProjeto,
} from '../../compartilhado/arvore/contrato';
import type { CodigoErro, Resultado } from '../../compartilhado/erros';
import type { PortaDaArvore } from './porta-da-arvore';

export type LeituraDaPasta =
  | { tipo: 'lendo'; desde: number; anterior: ListagemDaPasta | null }
  | { tipo: 'lida'; listagem: ListagemDaPasta }
  | { tipo: 'erro'; codigo: CodigoErro };

export interface ArvoreDoProjeto {
  /** Relativos das pastas abertas; a raiz `''` está sempre aqui. Subpasta aberta de pasta fechada continua (volta aberta). */
  abertas: ReadonlySet<string>;
  /** Leitura de cada pasta aberta e visível (todas as mães abertas). */
  leituras: ReadonlyMap<string, LeituraDaPasta>;
  selecionado: string | null;
  /** Última rolagem guardada, em px (vale para voltar ao projeto; ver `guardarRolagem`). */
  rolagem: number;
  observacao: EstadoDaObservacao;
}

export interface Relogio {
  /** Milissegundos de `Date.now()` (o `desde` da leitura). */
  agora(): number;
  /** Chama `f` a cada `ms`; devolve a função que para. */
  aCada(ms: number, f: () => void): () => void;
}

export interface EstadoDaArvore {
  retrato(projetoId: string): ArvoreDoProjeto;
  /** Para `useSyncExternalStore`; devolve a função que cancela. */
  assinar(ouvinte: () => void): () => void;
  /** Torna o projeto o ativo: lê a raiz, relista as pastas abertas dele e pede o estado da observação. */
  entrar(projeto: { id: string; pastaId: string }): void;
  /** Nenhum projeto ativo: para a consulta periódica. O projeto continua lembrado. */
  sair(): void;
  alternar(projetoId: string, relativo: string): void;
  /** Abre e lê a pasta (toda vez que é aberta, R-02.2, R-02.9), mais as subpastas abertas que voltam a aparecer. */
  abrir(projetoId: string, relativo: string): void;
  /** Descarta as leituras da pasta e das de baixo; as subpastas abertas continuam em `abertas`. */
  fechar(projetoId: string, relativo: string): void;
  selecionar(projetoId: string, relativo: string | null): void;
  /**
   * Guarda a rolagem sem avisar os assinantes nem trocar o retrato (ela muda a cada quadro e as linhas não podem ser
   * refeitas na rolagem). O valor entra no retrato na próxima mudança do projeto; `sair` e `entrar` o publicam.
   */
  guardarRolagem(projetoId: string, px: number): void;
  /** "Atualizar" (D-153): reassina no principal e, com sucesso, relista todas as pastas abertas. */
  atualizar(projetoId: string): Promise<void>;
  /** Projeto fechado: some com tudo dele e para o relógio se era o ativo. */
  esquecer(projetoId: string): void;
  /** Cancela a assinatura de `arvore.mudou` e o relógio (fim da página). */
  encerrar(): void;
}

const RELOGIO_PADRAO: Relogio = {
  agora: () => Date.now(),
  aCada(ms, f) {
    const id = setInterval(f, ms);
    return () => clearInterval(id);
  },
};

const VAZIO: ArvoreDoProjeto = {
  abertas: new Set(['']),
  leituras: new Map(),
  selecionado: null,
  rolagem: 0,
  observacao: 'iniciando',
};

/** Leitura em curso de uma pasta: existe no mapa `correndo` enquanto a resposta não chegou. */
interface Controle {
  deNovo: boolean;
  fim: Promise<void>;
}

interface Projeto {
  id: string;
  pastaId: string;
  abertas: ReadonlySet<string>;
  leituras: ReadonlyMap<string, LeituraDaPasta>;
  selecionado: string | null;
  rolagem: number;
  observacao: EstadoDaObservacao;
  /** Sobe a cada estado de observação aplicado: resposta de `estadoDaObservacao` pedida antes de um evento é velha. */
  versaoDaObservacao: number;
  correndo: Map<string, Controle>;
  retrato: ArvoreDoProjeto | null;
}

interface Consulta {
  projeto: Projeto;
  parar: () => void;
  rodando: boolean;
}

function pai(relativo: string): string {
  const i = relativo.lastIndexOf('\\');
  return i === -1 ? '' : relativo.slice(0, i);
}

function ultimo(relativo: string): string {
  return relativo.slice(relativo.lastIndexOf('\\') + 1);
}

function profundidade(relativo: string): number {
  if (relativo === '') return 0;
  let n = 1;
  for (let i = relativo.indexOf('\\'); i !== -1; i = relativo.indexOf('\\', i + 1)) n++;
  return n;
}

/** A pasta ou algo abaixo dela. */
function noRamo(pasta: string, relativo: string): boolean {
  if (pasta === '') return true;
  return relativo === pasta || relativo.startsWith(pasta + '\\');
}

/** A listagem traz todos os nomes da pasta (não foi cortada pelo teto). */
function listagemCompleta(listagem: ListagemDaPasta): boolean {
  return listagem.total <= listagem.nomes.length;
}

async function chamar<T>(f: () => Promise<Resultado<T>>): Promise<Resultado<T>> {
  try {
    return await f();
  } catch {
    // Canal que rejeita (falha de IPC) vale como erro inesperado, nunca como exceção solta.
    return { ok: false, erro: { codigo: 'INESPERADO', mensagem: '' } };
  }
}

export function criarEstadoDaArvore(porta: PortaDaArvore, relogio: Relogio = RELOGIO_PADRAO): EstadoDaArvore {
  const projetos = new Map<string, Projeto>();
  const ouvintes = new Set<() => void>();
  let ativoId: string | null = null;
  let consulta: Consulta | null = null;

  function notificar(): void {
    for (const ouvinte of [...ouvintes]) ouvinte();
  }

  function mudou(projeto: Projeto): void {
    projeto.retrato = null;
    notificar();
  }

  function vivo(projeto: Projeto): boolean {
    return projetos.get(projeto.id) === projeto;
  }

  function ativo(projeto: Projeto): boolean {
    return ativoId === projeto.id && vivo(projeto);
  }

  /** Todas as mães abertas (a própria pasta não entra na conta). */
  function visivel(projeto: Projeto, relativo: string): boolean {
    for (let i = relativo.indexOf('\\'); i !== -1; i = relativo.indexOf('\\', i + 1)) {
      if (!projeto.abertas.has(relativo.slice(0, i))) return false;
    }
    return true;
  }

  /** Pastas abertas e visíveis, as mais rasas primeiro (a raiz é a primeira). */
  function abertasVisiveis(projeto: Projeto, dentroDe = ''): string[] {
    return [...projeto.abertas]
      .filter((relativo) => noRamo(dentroDe, relativo) && visivel(projeto, relativo))
      .sort((a, b) => profundidade(a) - profundidade(b));
  }

  /**
   * Tira a pasta e as de baixo de `abertas`, `leituras` e das leituras em curso (as respostas delas serão descartadas). Com
   * `tambemAbertas` a pasta sumiu do disco: a seleção que estava nesse ramo também sai.
   */
  function tirarRamo(projeto: Projeto, pasta: string, tambemAbertas: boolean): void {
    if (tambemAbertas) {
      projeto.abertas = new Set([...projeto.abertas].filter((r) => !noRamo(pasta, r)));
      if (projeto.selecionado !== null && noRamo(pasta, projeto.selecionado)) projeto.selecionado = null;
    }
    projeto.leituras = new Map([...projeto.leituras].filter(([r]) => !noRamo(pasta, r)));
    for (const r of [...projeto.correndo.keys()]) if (noRamo(pasta, r)) projeto.correndo.delete(r);
  }

  /**
   * O item veio da mãe como link `nao-conferido` (D-147): "não encontrado" ao abri-lo é a conferência dizendo que o link
   * está quebrado (ou não é pasta), não que ele sumiu. A pasta fica aberta com a linha de erro, em vez de fechar sem aviso.
   */
  function naoConferidoNaMae(projeto: Projeto, relativo: string): boolean {
    const mae = projeto.leituras.get(pai(relativo));
    const listagem = mae?.tipo === 'lida' ? mae.listagem : mae?.tipo === 'lendo' ? mae.anterior : null;
    if (listagem === null || listagem === undefined) return false;
    const i = listagem.nomes.indexOf(ultimo(relativo));
    return i !== -1 && listagem.links[i] === 'nao-conferido';
  }

  function marcarLendo(projeto: Projeto, relativo: string): void {
    const atual = projeto.leituras.get(relativo);
    const anterior = atual?.tipo === 'lida' ? atual.listagem : atual?.tipo === 'lendo' ? atual.anterior : null;
    const leituras = new Map(projeto.leituras);
    leituras.set(relativo, { tipo: 'lendo', desde: relogio.agora(), anterior });
    projeto.leituras = leituras;
    mudou(projeto);
  }

  /** Lê a pasta, se ela está aberta e visível e o projeto é o ativo. Resolve quando a leitura (e a de "de novo") termina. */
  function ler(projeto: Projeto, relativo: string): Promise<void> {
    if (!ativo(projeto) || !projeto.abertas.has(relativo) || !visivel(projeto, relativo)) return Promise.resolve();
    const emCurso = projeto.correndo.get(relativo);
    if (emCurso !== undefined) {
      emCurso.deNovo = true;
      return emCurso.fim;
    }
    const controle: Controle = { deNovo: false, fim: Promise.resolve() };
    projeto.correndo.set(relativo, controle);
    marcarLendo(projeto, relativo);
    const pedido = { projetoId: projeto.id, pastaId: projeto.pastaId, relativo };
    controle.fim = chamar(() => porta.listarPasta(pedido)).then((resposta) => concluir(projeto, relativo, controle, resposta));
    return controle.fim;
  }

  async function concluir(projeto: Projeto, relativo: string, controle: Controle, resposta: Resultado<ListagemDaPasta>): Promise<void> {
    // Velha: o projeto foi esquecido ou trocou de pasta, ou a pasta foi fechada ou renomeada durante a leitura.
    if (!vivo(projeto) || projeto.correndo.get(relativo) !== controle) return;
    projeto.correndo.delete(relativo);
    if (resposta.ok) {
      const leituras = new Map(projeto.leituras);
      leituras.set(relativo, { tipo: 'lida', listagem: resposta.valor });
      projeto.leituras = leituras;
      conciliarFilhas(projeto, relativo, resposta.valor);
      conciliarSelecao(projeto, relativo, resposta.valor);
      mudou(projeto);
    } else if (resposta.erro.codigo === 'NAO_ENCONTRADO' && relativo !== '' && !naoConferidoNaMae(projeto, relativo)) {
      // A subpasta sumiu: sai de `abertas` (com as de baixo) e a mãe é relida.
      tirarRamo(projeto, relativo, true);
      mudou(projeto);
      void ler(projeto, pai(relativo));
      return;
    } else {
      const leituras = new Map(projeto.leituras);
      leituras.set(relativo, { tipo: 'erro', codigo: resposta.erro.codigo });
      projeto.leituras = leituras;
      mudou(projeto);
    }
    if (controle.deNovo) await ler(projeto, relativo);
  }

  /**
   * Pasta aberta que sumiu da listagem da mãe: se há uma pasta com o mesmo nome sem caixa (renomeação só de caixa,
   * CA-C.4), o caminho dela e o das de baixo são trocados em `abertas`, `leituras` e `selecionado`; senão ela sai. Listagem
   * cortada pelo teto (`total` maior que os nomes) não prova que um nome sumiu: o ausente só fica onde está.
   */
  function conciliarFilhas(projeto: Projeto, mae: string, listagem: ListagemDaPasta): void {
    const filhas = [...projeto.abertas].filter((r) => r !== '' && pai(r) === mae);
    if (filhas.length === 0) return;
    const exatos = new Set<string>();
    const semCaixa = new Map<string, string>();
    for (let i = 0; i < listagem.nomes.length; i++) {
      const nome = listagem.nomes[i] ?? '';
      if (listagem.tipos[i] !== 'pasta' || listagem.links[i] === 'quebrado') continue;
      exatos.add(nome);
      const chave = nome.toLowerCase();
      if (!semCaixa.has(chave)) semCaixa.set(chave, nome);
    }
    const prefixo = mae === '' ? '' : mae + '\\';
    for (const filha of filhas) {
      const nome = ultimo(filha);
      if (exatos.has(nome)) continue;
      const novo = semCaixa.get(nome.toLowerCase());
      if (novo !== undefined && !projeto.abertas.has(prefixo + novo)) renomear(projeto, filha, prefixo + novo);
      else if (listagemCompleta(listagem)) tirarRamo(projeto, filha, true);
    }
  }

  /**
   * O item selecionado (arquivo ou pasta) direto na mãe relida e ausente da listagem completa: se há um nome igual sem caixa
   * (renomeação só de caixa, CA-C.4), a seleção passa a ele; senão ele sumiu e a seleção sai. Listagem cortada não prova a
   * ausência; a seleção fica.
   */
  function conciliarSelecao(projeto: Projeto, mae: string, listagem: ListagemDaPasta): void {
    const selecionado = projeto.selecionado;
    if (selecionado === null || selecionado === '' || pai(selecionado) !== mae || !listagemCompleta(listagem)) return;
    const nome = ultimo(selecionado);
    if (listagem.nomes.includes(nome)) return;
    const semCaixa = nome.toLowerCase();
    const novo = listagem.nomes.find((n) => n.toLowerCase() === semCaixa);
    projeto.selecionado = novo === undefined ? null : (mae === '' ? '' : mae + '\\') + novo;
  }

  function renomear(projeto: Projeto, de: string, para: string): void {
    const trocar = (r: string): string => (noRamo(de, r) ? para + r.slice(de.length) : r);
    const interrompidas = [...projeto.correndo.keys()].filter((r) => noRamo(de, r));
    for (const r of interrompidas) projeto.correndo.delete(r);
    projeto.abertas = new Set([...projeto.abertas].map(trocar));
    projeto.leituras = new Map([...projeto.leituras].map(([r, leitura]) => [trocar(r), leitura] as const));
    if (projeto.selecionado !== null) projeto.selecionado = trocar(projeto.selecionado);
    // As leituras em curso no caminho antigo foram descartadas; refeitas no caminho novo (a anterior fica na tela).
    for (const r of interrompidas) void ler(projeto, trocar(r));
  }

  function relerTodas(projeto: Projeto): void {
    for (const relativo of abertasVisiveis(projeto)) void ler(projeto, relativo);
  }

  function definirObservacao(projeto: Projeto, estado: EstadoDaObservacao): void {
    projeto.versaoDaObservacao++;
    if (projeto.observacao === estado) return;
    projeto.observacao = estado;
    mudou(projeto);
    ajustarConsulta();
  }

  function pedirObservacao(projeto: Projeto): void {
    const versao = projeto.versaoDaObservacao;
    void chamar(() => porta.estadoDaObservacao({ projetoId: projeto.id, pastaId: projeto.pastaId })).then((resposta) => {
      if (!resposta.ok || !vivo(projeto) || projeto.versaoDaObservacao !== versao) return;
      definirObservacao(projeto, resposta.valor.estado);
    });
  }

  function pararConsulta(): void {
    if (consulta === null) return;
    consulta.parar();
    consulta = null;
  }

  /** Relógio ligado só com o projeto ativo em `consulta` (D-145); qualquer outra situação o para. */
  function ajustarConsulta(): void {
    const projeto = ativoId === null ? undefined : projetos.get(ativoId);
    if (projeto === undefined || projeto.observacao !== 'consulta') {
      pararConsulta();
      return;
    }
    if (consulta !== null && consulta.projeto !== projeto) pararConsulta();
    if (consulta !== null) return;
    const nova: Consulta = { projeto, parar: () => undefined, rodando: false };
    consulta = nova;
    nova.parar = relogio.aCada(INTERVALO_DA_CONSULTA_MS, () => void rodada(nova));
  }

  /** Uma rodada: até `LIMITE_DE_PASTAS_POR_CONSULTA` abertas, as mais rasas primeiro, uma por vez. */
  async function rodada(c: Consulta): Promise<void> {
    if (c.rodando || consulta !== c) return;
    c.rodando = true;
    try {
      for (const relativo of abertasVisiveis(c.projeto).slice(0, LIMITE_DE_PASTAS_POR_CONSULTA)) {
        if (consulta !== c) break;
        await ler(c.projeto, relativo);
      }
    } finally {
      c.rodando = false;
    }
  }

  function aoMudar(m: MudancaDoProjeto): void {
    const projeto = projetos.get(m.projetoId);
    if (projeto === undefined || projeto.pastaId !== m.pastaId) return;
    const mudanca = m.mudanca;
    if (mudanca.tipo === 'observacao') {
      definirObservacao(projeto, mudanca.estado);
      return;
    }
    if (!ativo(projeto)) return;
    if (mudanca.tipo === 'todas') {
      relerTodas(projeto);
      return;
    }
    for (const relativo of mudanca.pastas) void ler(projeto, relativo);
  }

  const cancelarMudancas = porta.aoMudar(aoMudar);

  function doProjeto(projetoId: string): Projeto | undefined {
    return projetos.get(projetoId);
  }

  function abrir(projetoId: string, relativo: string): void {
    const projeto = doProjeto(projetoId);
    if (projeto === undefined || relativo === '' || projeto.abertas.has(relativo)) return;
    projeto.abertas = new Set(projeto.abertas).add(relativo);
    mudou(projeto);
    // A pasta e as subpastas abertas que voltam a aparecer com ela.
    for (const r of abertasVisiveis(projeto, relativo)) void ler(projeto, r);
  }

  function fechar(projetoId: string, relativo: string): void {
    const projeto = doProjeto(projetoId);
    if (projeto === undefined || relativo === '' || !projeto.abertas.has(relativo)) return;
    const abertas = new Set(projeto.abertas);
    abertas.delete(relativo);
    projeto.abertas = abertas;
    tirarRamo(projeto, relativo, false);
    mudou(projeto);
  }

  return {
    retrato(projetoId) {
      const projeto = projetos.get(projetoId);
      if (projeto === undefined) return VAZIO;
      projeto.retrato ??= {
        abertas: projeto.abertas,
        leituras: projeto.leituras,
        selecionado: projeto.selecionado,
        rolagem: projeto.rolagem,
        observacao: projeto.observacao,
      };
      return projeto.retrato;
    },

    assinar(ouvinte) {
      ouvintes.add(ouvinte);
      return () => {
        ouvintes.delete(ouvinte);
      };
    },

    entrar({ id, pastaId }) {
      let projeto = projetos.get(id);
      if (projeto === undefined || projeto.pastaId !== pastaId) {
        projeto = {
          id,
          pastaId,
          abertas: new Set(['']),
          leituras: new Map(),
          selecionado: null,
          rolagem: 0,
          observacao: 'iniciando',
          versaoDaObservacao: 0,
          correndo: new Map(),
          retrato: null,
        };
        projetos.set(id, projeto);
      }
      ativoId = id;
      ajustarConsulta();
      mudou(projeto);
      // O conteúdo pode ter mudado enquanto o projeto estava fora (R-02.5, CA-C.4).
      relerTodas(projeto);
      pedirObservacao(projeto);
    },

    sair() {
      const projeto = ativoId === null ? undefined : projetos.get(ativoId);
      ativoId = null;
      pararConsulta();
      if (projeto !== undefined) mudou(projeto);
    },

    alternar(projetoId, relativo) {
      const projeto = doProjeto(projetoId);
      if (projeto === undefined) return;
      if (projeto.abertas.has(relativo)) fechar(projetoId, relativo);
      else abrir(projetoId, relativo);
    },

    abrir,
    fechar,

    selecionar(projetoId, relativo) {
      const projeto = doProjeto(projetoId);
      if (projeto === undefined || projeto.selecionado === relativo) return;
      projeto.selecionado = relativo;
      mudou(projeto);
    },

    guardarRolagem(projetoId, px) {
      const projeto = doProjeto(projetoId);
      if (projeto !== undefined) projeto.rolagem = px;
    },

    async atualizar(projetoId) {
      const projeto = doProjeto(projetoId);
      if (projeto === undefined) return;
      const resposta = await chamar(() => porta.atualizar({ projetoId: projeto.id, pastaId: projeto.pastaId }));
      // O `todas` do principal chega depois e cai na regra de "de novo" das leituras que esta relistagem abriu.
      if (resposta.ok && ativo(projeto)) relerTodas(projeto);
    },

    esquecer(projetoId) {
      if (!projetos.delete(projetoId)) return;
      if (ativoId === projetoId) ativoId = null;
      ajustarConsulta();
      notificar();
    },

    encerrar() {
      cancelarMudancas();
      pararConsulta();
      ativoId = null;
    },
  };
}
