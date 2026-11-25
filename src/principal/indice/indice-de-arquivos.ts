// Índice dos arquivos de cada projeto para "abrir arquivo pelo nome" (F-12, R-12.2), no principal. A lista de um projeto é
// montada na primeira busca, de forma assíncrona (a busca responde `indexando` e um evento avisa quando ela fica pronta), e
// depois é mantida pelos eventos da observação de disco que a árvore já tem (D-052, D-181): nenhuma assinatura nova. Projeto
// sem observação ativa (rede, observação que falhou) é remontado quando a lista tem mais de alguns segundos e alguém busca.
//
// Limites, para nada aqui travar o principal nem crescer sem teto: cada pasta é lida com prazo (D-105) e algumas de cada vez;
// a lista para em 50.000 arquivos (R-12.2); a montagem inteira tem prazo; links não são seguidos (nada de fora do projeto é
// listado); `.git`, `node_modules` e o temporário de gravação ficam de fora. A busca é feita aqui, sobre a lista em memória: a
// interface só manda o texto digitado e recebe os 50 melhores caminhos relativos (D-050). Nada de nome ou caminho vai ao log.
import {
  caminhoIgnoradoNoIndice,
  ignoradoNoIndice,
  LIMITE_DE_RESULTADOS,
  LIMITE_DO_INDICE,
  type EstadoDoIndice,
  type MudancaDoIndice,
  type ResultadoDaBusca,
} from '../../compartilhado/indice/contrato';
import { melhores, prepararCandidato, type Candidato } from '../../compartilhado/indice/casar';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import { lerPastaParaIndice, type ConteudoDaPasta } from '../arquivos/pasta-para-indice';
import { comPrazo, PRAZO_PADRAO_MS } from '../arquivos/prazo';
import type { EventosDeDiscoDoProjeto, GerenteDeObservacao } from '../arvore/gerente-de-observacao';
import { pastaMaeDoRelativo } from '../arvore/caminho-do-evento';
import { registrar, registrarErro } from '../log/log';
import type { ServicoDeProjetos } from '../projetos/servico';
import type { Relogio } from '../projetos/sonda';

/** Quantas pastas são lidas ao mesmo tempo na montagem. */
const PASTAS_AO_MESMO_TEMPO = 8;
/** Prazo da montagem inteira: estourou, a lista vale com o que foi lido até ali. */
export const PRAZO_DA_MONTAGEM_MS = 60_000;
/** Os eventos de disco são juntados por este tempo antes de as pastas serem relidas (CA-12.2 pede até 2 s). */
export const ATRASO_DAS_MUDANCAS_MS = 200;
/** Intervalo mínimo entre o começo de duas montagens completas do mesmo projeto. */
export const INTERVALO_ENTRE_MONTAGENS_MS = 5_000;
/** Acima disto, em vez de reler pasta por pasta, a lista é remontada. */
export const LIMITE_DE_PASTAS_SUJAS = 256;
/** Sem observação ativa, a lista com mais do que isto é remontada quando alguém busca. */
export const VALIDADE_SEM_OBSERVACAO_MS = 5_000;

const RELOGIO_REAL: Relogio = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (alca) => clearTimeout(alca as NodeJS.Timeout),
};

export interface DependenciasDoIndice {
  servico: Pick<ServicoDeProjetos, 'raizDe' | 'visao' | 'aoMudar'>;
  gerente: Pick<GerenteDeObservacao, 'aoEventosDeDisco' | 'estado'>;
  /** A leitura confinada de uma pasta (padrão: `lerPastaParaIndice`). Os testes trocam a borda. */
  ler?: (raizReal: string, relativo: string) => Promise<Resultado<ConteudoDaPasta>>;
  relogio?: Relogio;
  agora?: () => number;
  /** Teto de arquivos da lista (padrão: 50.000, R-12.2). */
  limite?: number;
  prazoDaPastaMs?: number;
  prazoDaMontagemMs?: number;
}

export interface ListaDoIndice {
  estado: EstadoDoIndice;
  arquivos: readonly Candidato[];
  pastas: readonly Candidato[];
  limitado: boolean;
}

export interface IndiceDeArquivos {
  /** Os melhores arquivos do projeto para o texto digitado. A primeira chamada de um projeto começa a montar a lista dele. */
  buscar(projetoId: string, pastaId: string, consulta: string): Resultado<ResultadoDaBusca>;
  listar(projetoId: string, pastaId: string): Resultado<ListaDoIndice>;
  /** Avisado quando a lista de um projeto fica pronta ou muda. */
  aoMudar(ouvinte: (mudanca: MudancaDoIndice) => void): () => void;
  encerrar(): void;
}

/** A lista de um projeto: os nomes dos arquivos de cada pasta percorrida (toda pasta percorrida tem chave, mesmo vazia). */
interface Lista {
  porPasta: Map<string, string[]>;
  total: number;
  limitado: boolean;
}

interface Indice {
  projetoId: string;
  pastaId: string;
  raiz: string;
  estado: 'indexando' | 'pronto';
  lista: Lista;
  /** A lista achatada e pronta para comparar; refeita depois de cada mudança. */
  candidatos: Candidato[] | null;
  /** Pastas com evento de disco ainda não relidas. */
  sujas: Set<string>;
  relogioDasSujas: unknown;
  aplicando: boolean;
  montando: boolean;
  /** Pediram outra montagem durante a que está correndo. */
  refazer: boolean;
  relogioDaMontagem: unknown;
  inicioDaMontagem: number | null;
  montadoEm: number;
}

const novaLista = (): Lista => ({ porPasta: new Map(), total: 0, limitado: false });
const juntar = (pasta: string, nome: string): string => (pasta === '' ? nome : `${pasta}\\${nome}`);

export function criarIndiceDeArquivos(deps: DependenciasDoIndice): IndiceDeArquivos {
  const { servico, gerente } = deps;
  const ler = deps.ler ?? lerPastaParaIndice;
  const relogio = deps.relogio ?? RELOGIO_REAL;
  const agora = deps.agora ?? (() => Date.now());
  const limite = deps.limite ?? LIMITE_DO_INDICE;
  const prazoDaPastaMs = deps.prazoDaPastaMs ?? PRAZO_PADRAO_MS;
  const prazoDaMontagemMs = deps.prazoDaMontagemMs ?? PRAZO_DA_MONTAGEM_MS;
  const indices = new Map<string, Indice>();
  const ouvintes = new Set<(mudanca: MudancaDoIndice) => void>();
  let encerrado = false;

  const vivo = (indice: Indice): boolean => !encerrado && indices.get(indice.projetoId) === indice;

  const emitir = (indice: Indice): void => {
    if (!vivo(indice)) return;
    const mudanca: MudancaDoIndice = { projetoId: indice.projetoId, pastaId: indice.pastaId, estado: indice.estado };
    for (const ouvinte of [...ouvintes]) {
      try {
        ouvinte(mudanca);
      } catch (erro) {
        registrarErro('indice', 'indice.ouvinte', erro);
      }
    }
  };

  /** Nunca rejeita: pasta que não deu para ler (ou passou do prazo) volta como falha. */
  const lerComPrazo = (raiz: string, pasta: string): Promise<Resultado<ConteudoDaPasta>> =>
    comPrazo(() => ler(raiz, pasta), prazoDaPastaMs).catch((): Resultado<ConteudoDaPasta> => falha('INESPERADO'));

  /** Guarda os arquivos de uma pasta (até o teto) e devolve as subpastas que ainda falta percorrer. */
  const registrarPasta = (lista: Lista, pasta: string, conteudo: ConteudoDaPasta): string[] => {
    const arquivos = conteudo.arquivos.filter((nome) => !ignoradoNoIndice(nome));
    const cabem = limite - lista.total + (lista.porPasta.get(pasta)?.length ?? 0);
    lista.total -= lista.porPasta.get(pasta)?.length ?? 0;
    if (arquivos.length > cabem) {
      arquivos.length = Math.max(0, cabem);
      lista.limitado = true;
    }
    lista.porPasta.set(pasta, arquivos);
    lista.total += arquivos.length;
    return lista.limitado ? [] : conteudo.pastas.filter((nome) => !ignoradoNoIndice(nome)).map((nome) => juntar(pasta, nome));
  };

  /**
   * Percorre as pastas a partir das `iniciais`, em largura (com o teto, ficam os arquivos mais perto da raiz), algumas de cada
   * vez. Para quando a fila acaba, a lista chega ao teto ou `continuar` diz que não. Nunca rejeita.
   */
  const percorrer = (lista: Lista, raiz: string, iniciais: readonly string[], continuar: () => boolean): Promise<void> =>
    new Promise<void>((resolver) => {
      const fila = [...iniciais];
      let cabeca = 0;
      let ativos = 0;
      const seguir = (): void => {
        while (ativos < PASTAS_AO_MESMO_TEMPO && cabeca < fila.length && !lista.limitado && continuar()) {
          const pasta = fila[cabeca++]!;
          ativos++;
          void lerComPrazo(raiz, pasta)
            .then((lido) => {
              if (lido.ok && !lista.limitado && continuar()) fila.push(...registrarPasta(lista, pasta, lido.valor));
            })
            .catch((erro: unknown) => registrarErro('indice', 'indice.percorrer', erro))
            .finally(() => {
              ativos--;
              seguir();
            });
        }
        if (ativos === 0) resolver();
      };
      seguir();
    });

  const removerSubarvore = (lista: Lista, pasta: string): boolean => {
    const prefixo = `${pasta}\\`;
    let removeu = false;
    for (const [chave, nomes] of lista.porPasta) {
      if (chave !== pasta && !chave.startsWith(prefixo)) continue;
      lista.total -= nomes.length;
      lista.porPasta.delete(chave);
      removeu = true;
    }
    return removeu;
  };

  /** As subpastas diretas de `pasta` que a lista conhece. */
  const filhasConhecidas = (lista: Lista, pasta: string): string[] => {
    const prefixo = pasta === '' ? '' : `${pasta}\\`;
    const filhas: string[] = [];
    for (const chave of lista.porPasta.keys()) {
      if (chave === pasta || !chave.startsWith(prefixo)) continue;
      if (!chave.includes('\\', prefixo.length)) filhas.push(chave);
    }
    return filhas;
  };

  /** Lê de novo uma pasta que teve evento de disco e acerta a lista; devolve se algo mudou. */
  const reler = async (indice: Indice, pasta: string): Promise<boolean> => {
    const lista = indice.lista;
    if (!lista.porPasta.has(pasta)) return false;
    const lido = await lerComPrazo(indice.raiz, pasta);
    if (!vivo(indice) || indice.lista !== lista || !lista.porPasta.has(pasta)) return false;
    if (!lido.ok) {
      const { codigo } = lido.erro;
      // A pasta sumiu, virou arquivo ou passou a apontar para fora: tudo o que estava nela sai. Outra falha (prazo, acesso)
      // não diz nada sobre o conteúdo: a lista fica como está.
      if (codigo !== 'NAO_ENCONTRADO' && codigo !== 'FORA_DO_PROJETO') return false;
      if (pasta !== '') return removerSubarvore(lista, pasta);
      const tinha = lista.total > 0 || lista.porPasta.size > 1;
      lista.porPasta = new Map([['', []]]);
      lista.total = 0;
      return tinha;
    }
    const antes = lista.porPasta.get(pasta) ?? [];
    const agoraNaPasta = lido.valor.arquivos.filter((nome) => !ignoradoNoIndice(nome));
    let mudou = antes.length !== agoraNaPasta.length || agoraNaPasta.some((nome, i) => nome !== antes[i]);
    const subpastas = registrarPasta(lista, pasta, lido.valor);
    const atuais = new Set(lista.limitado ? lido.valor.pastas.filter((nome) => !ignoradoNoIndice(nome)).map((nome) => juntar(pasta, nome)) : subpastas);
    for (const conhecida of filhasConhecidas(lista, pasta)) {
      if (!atuais.has(conhecida)) mudou = removerSubarvore(lista, conhecida) || mudou;
    }
    const novas = subpastas.filter((subpasta) => !lista.porPasta.has(subpasta));
    if (novas.length > 0) {
      const pastasAntes = lista.porPasta.size;
      await percorrer(lista, indice.raiz, novas, () => vivo(indice) && indice.lista === lista);
      mudou = mudou || lista.porPasta.size !== pastasAntes;
    }
    return mudou;
  };

  const agendarSujas = (indice: Indice): void => {
    if (indice.relogioDasSujas !== null || !vivo(indice)) return;
    indice.relogioDasSujas = relogio.setTimeout(() => {
      indice.relogioDasSujas = null;
      void aplicarSujas(indice);
    }, ATRASO_DAS_MUDANCAS_MS);
  };

  /** Relê as pastas com evento. Uma rodada por vez por projeto; durante uma montagem, espera ela acabar. */
  const aplicarSujas = async (indice: Indice): Promise<void> => {
    if (!vivo(indice) || indice.montando || indice.aplicando || indice.estado !== 'pronto') return;
    indice.aplicando = true;
    try {
      while (indice.sujas.size > 0 && vivo(indice) && !indice.montando) {
        // Lista no teto (o que saiu abre vaga para o que ficou de fora) ou pastas demais: remonta de uma vez.
        if (indice.lista.limitado || indice.sujas.size > LIMITE_DE_PASTAS_SUJAS) {
          indice.sujas.clear();
          pedirMontagem(indice);
          break;
        }
        // Evento dentro de pasta que a lista ainda não conhece (pasta nova): relê a pasta conhecida mais próxima, acima dela.
        const lote = new Set<string>();
        for (let pasta of indice.sujas) {
          while (pasta !== '' && !indice.lista.porPasta.has(pasta)) pasta = pastaMaeDoRelativo(pasta);
          lote.add(pasta);
        }
        indice.sujas.clear();
        let mudou = false;
        for (const pasta of lote) {
          if (!vivo(indice) || indice.montando) break;
          mudou = (await reler(indice, pasta)) || mudou;
        }
        if (mudou) {
          indice.candidatos = null;
          emitir(indice);
        }
      }
    } catch (erro) {
      registrarErro('indice', 'indice.aplicar', erro);
    } finally {
      indice.aplicando = false;
    }
  };

  /** Monta a lista inteira numa lista nova e só então troca: quem busca durante a remontagem usa a anterior. */
  const montar = async (indice: Indice): Promise<void> => {
    if (!vivo(indice) || indice.montando) return;
    indice.montando = true;
    indice.refazer = false;
    const inicio = agora();
    indice.inicioDaMontagem = inicio;
    // O que mudou até aqui a montagem já vai ler; o que mudar durante ela fica em `sujas` e é relido no fim.
    indice.sujas.clear();
    const lista = novaLista();
    lista.porPasta.set('', []);
    try {
      await percorrer(lista, indice.raiz, [''], () => vivo(indice) && agora() - inicio < prazoDaMontagemMs);
    } catch (erro) {
      registrarErro('indice', 'indice.montar', erro);
    }
    indice.montando = false;
    if (!vivo(indice)) return;
    indice.lista = lista;
    indice.candidatos = null;
    indice.estado = 'pronto';
    indice.montadoEm = agora();
    // Só contagens e duração: nenhum nome nem caminho.
    registrar({
      nivel: 'info',
      origem: 'indice',
      codigo: 'indice.montado',
      dados: { duracaoMs: agora() - inicio, estado: `arquivos=${lista.total} pastas=${lista.porPasta.size} limitado=${lista.limitado ? 'sim' : 'nao'}` },
    });
    emitir(indice);
    if (indice.refazer) pedirMontagem(indice);
    else if (indice.sujas.size > 0) agendarSujas(indice);
  };

  /** Pede uma montagem completa, sem começar duas ao mesmo tempo nem mais de uma a cada `INTERVALO_ENTRE_MONTAGENS_MS`. */
  const pedirMontagem = (indice: Indice): void => {
    if (!vivo(indice)) return;
    if (indice.montando) {
      indice.refazer = true;
      return;
    }
    if (indice.relogioDaMontagem !== null) return;
    const espera = indice.inicioDaMontagem === null ? 0 : Math.max(0, INTERVALO_ENTRE_MONTAGENS_MS - (agora() - indice.inicioDaMontagem));
    if (espera === 0) {
      void montar(indice);
      return;
    }
    indice.relogioDaMontagem = relogio.setTimeout(() => {
      indice.relogioDaMontagem = null;
      void montar(indice);
    }, espera);
  };

  const descartar = (indice: Indice): void => {
    if (indices.get(indice.projetoId) === indice) indices.delete(indice.projetoId);
    if (indice.relogioDasSujas !== null) relogio.clearTimeout(indice.relogioDasSujas);
    if (indice.relogioDaMontagem !== null) relogio.clearTimeout(indice.relogioDaMontagem);
    indice.relogioDasSujas = null;
    indice.relogioDaMontagem = null;
    indice.sujas.clear();
    indice.candidatos = null;
  };

  const aoEventos = ({ projetoId, relativos }: EventosDeDiscoDoProjeto): void => {
    const indice = indices.get(projetoId);
    if (!indice || encerrado) return;
    // Pode ter mudado qualquer coisa (a observação acabou de ligar, houve erro ou o evento é da própria raiz).
    if (relativos === null) {
      pedirMontagem(indice);
      return;
    }
    let algum = false;
    for (const relativo of relativos) {
      // A maior parte dos eventos de um projeto vem de `node_modules` e de `.git`: saem aqui, sem custo.
      if (caminhoIgnoradoNoIndice(relativo)) continue;
      indice.sujas.add(pastaMaeDoRelativo(relativo));
      algum = true;
      if (indice.sujas.size > LIMITE_DE_PASTAS_SUJAS) break;
    }
    if (algum) agendarSujas(indice);
  };

  const candidatosDe = (indice: Indice): Candidato[] => {
    if (indice.candidatos === null) {
      const candidatos: Candidato[] = [];
      for (const [pasta, nomes] of indice.lista.porPasta) for (const nome of nomes) candidatos.push(prepararCandidato(juntar(pasta, nome)));
      indice.candidatos = candidatos;
    }
    return indice.candidatos;
  };

  const pararDeOuvirDisco = gerente.aoEventosDeDisco(aoEventos);
  // Projeto que saiu da barra, ficou indisponível ou mudou de pasta perde a lista: a próxima busca monta outra.
  const pararDeOuvirProjetos = servico.aoMudar(() => {
    for (const indice of [...indices.values()]) if (servico.raizDe(indice.projetoId, indice.pastaId) !== indice.raiz) descartar(indice);
  });

  const indiceDoProjeto = (projetoId: string, pastaId: string): Resultado<Indice> => {
    if (encerrado) return falha('NAO_ENCONTRADO', 'Projeto ou pasta não encontrado.');
    const raiz = servico.raizDe(projetoId, pastaId);
    if (raiz === null) return falha('NAO_ENCONTRADO', 'Projeto ou pasta não encontrado.');
    let indice = indices.get(projetoId);
    if (indice && (indice.raiz !== raiz || indice.pastaId !== pastaId)) {
      descartar(indice);
      indice = undefined;
    }
    if (!indice) {
      indice = {
        projetoId,
        pastaId,
        raiz,
        estado: 'indexando',
        lista: novaLista(),
        candidatos: null,
        sujas: new Set(),
        relogioDasSujas: null,
        aplicando: false,
        montando: false,
        refazer: false,
        relogioDaMontagem: null,
        inicioDaMontagem: null,
        montadoEm: 0,
      };
      indices.set(projetoId, indice);
      void montar(indice);
    } else if (indice.estado === 'pronto' && gerente.estado(projetoId) !== 'ativa' && agora() - indice.montadoEm > VALIDADE_SEM_OBSERVACAO_MS) {
      // Sem eventos de disco para este projeto: quem busca recebe a lista que há e ela é refeita por trás.
      pedirMontagem(indice);
    }
    return ok(indice);
  };

  return {
    buscar(projetoId, pastaId, consulta) {
      const obtido = indiceDoProjeto(projetoId, pastaId);
      if (!obtido.ok) return obtido;
      const indice = obtido.valor;
      if (indice.estado === 'indexando') return ok({ estado: 'indexando', resultados: [], total: 0, limitado: false });
      const { total, resultados } = melhores(consulta, candidatosDe(indice), LIMITE_DE_RESULTADOS);
      return ok({ estado: 'pronto', resultados, total, limitado: indice.lista.limitado });
    },

    listar(projetoId, pastaId) {
      const obtido = indiceDoProjeto(projetoId, pastaId);
      if (!obtido.ok) return obtido;
      const indice = obtido.valor;
      if (indice.estado === 'indexando') return ok({ estado: 'indexando', arquivos: [], pastas: [], limitado: false });
      const pastas = [...indice.lista.porPasta.keys()].filter((pasta) => pasta !== '').map(prepararCandidato);
      return ok({ estado: 'pronto', arquivos: candidatosDe(indice), pastas, limitado: indice.lista.limitado });
    },

    aoMudar(ouvinte) {
      ouvintes.add(ouvinte);
      return () => {
        ouvintes.delete(ouvinte);
      };
    },

    encerrar() {
      if (encerrado) return;
      encerrado = true;
      pararDeOuvirDisco();
      pararDeOuvirProjetos();
      for (const indice of [...indices.values()]) descartar(indice);
      ouvintes.clear();
    },
  };
}
