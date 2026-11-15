// O que a interface sabe da inteligência de linguagem (R-15.6, R-15.16): o estado dos servidores de cada projeto, como o
// principal o publica, e os problemas de cada aba com inteligência (a contagem e os itens da lista "Problemas"). Sem React e
// sem `window`. Quem alimenta é o gerente de linguagem (`gerente-de-linguagem.ts`); quem lê é a barra de status e a aba
// "Problemas".
import { piorEstado, type EstadoDaLinguagem, type EstadoDoServidor, type ServidorDeLinguagem } from '../../compartilhado/linguagem/contrato';

export interface ContagemDeProblemas {
  erros: number;
  avisos: number;
}

export type GravidadeListada = 'erro' | 'aviso' | 'informacao';

/** Um problema de uma aba como a lista o mostra: linha e coluna a partir de 1, no texto da aba quando foi publicado. */
export interface ProblemaListado {
  linha: number;
  coluna: number;
  gravidade: GravidadeListada;
  /** Texto do servidor: sempre mostrado como texto (R-15.10). */
  mensagem: string;
  origem: string | null;
}

export interface ProblemasDaAba {
  projetoId: string;
  linguagem: string;
  problemas: ContagemDeProblemas;
  itens: readonly ProblemaListado[];
}

/** Uma referência (ou definição entre várias) na aba "Referências de <símbolo>" (R-15.19): linha e coluna a partir de 1. */
export interface ReferenciaListada {
  /** `mimic-doc://` do arquivo, ou `mimic-lib://` de uma biblioteca do Mimic. */
  uri: string;
  /** O relativo como a lista mostra (o da pasta virtual, nas bibliotecas). */
  arquivo: string;
  linha: number;
  coluna: number;
  /** A linha do local, texto do arquivo (R-15.10: mostrado como texto). */
  trecho: string;
}

export interface ReferenciasDoProjeto {
  simbolo: string;
  /** `null` enquanto a busca está em andamento. */
  itens: readonly ReferenciaListada[] | null;
}

export interface RetratoDaLinguagem {
  porProjeto: ReadonlyMap<string, EstadoDaLinguagem>;
  /** Por aba com inteligência: o id de linguagem do protocolo e os problemas publicados. */
  porAba: ReadonlyMap<string, ProblemasDaAba>;
  /** A última busca de referências de cada projeto (a aba "Referências de <símbolo>" mostra esta). */
  referencias: ReadonlyMap<string, ReferenciasDoProjeto>;
}

export interface LojaDaLinguagem {
  /** O retrato atual; o mesmo objeto enquanto nada muda (para `useSyncExternalStore`). */
  obter(): RetratoDaLinguagem;
  assinar(ouvinte: () => void): () => void;
  definirEstado(estado: EstadoDaLinguagem): void;
  /** A aba passou a ter inteligência (sem problemas ainda) ou recebeu problemas novos. */
  definirAba(abaId: string, projetoId: string, linguagem: string, problemas: ContagemDeProblemas, itens?: readonly ProblemaListado[]): void;
  esquecerAba(abaId: string): void;
  definirReferencias(projetoId: string, referencias: ReferenciasDoProjeto): void;
}

const SEM_ITENS: readonly ProblemaListado[] = [];

export function criarLojaDaLinguagem(): LojaDaLinguagem {
  let retrato: RetratoDaLinguagem = { porProjeto: new Map(), porAba: new Map(), referencias: new Map() };
  const ouvintes = new Set<() => void>();
  const trocar = (novo: RetratoDaLinguagem): void => {
    retrato = novo;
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
    definirEstado(estado) {
      trocar({ ...retrato, porProjeto: new Map(retrato.porProjeto).set(estado.projetoId, estado) });
    },
    definirAba(abaId, projetoId, linguagem, problemas, itens = SEM_ITENS) {
      const atual = retrato.porAba.get(abaId);
      // Nada mudou (a mesma publicação vazia de novo): a barra e a lista não redesenham.
      if (atual && atual.linguagem === linguagem && atual.problemas.erros === problemas.erros && atual.problemas.avisos === problemas.avisos && atual.itens.length === 0 && itens.length === 0) return;
      trocar({ ...retrato, porAba: new Map(retrato.porAba).set(abaId, { projetoId, linguagem, problemas, itens }) });
    },
    esquecerAba(abaId) {
      if (!retrato.porAba.has(abaId)) return;
      const porAba = new Map(retrato.porAba);
      porAba.delete(abaId);
      trocar({ ...retrato, porAba });
    },
    definirReferencias(projetoId, referencias) {
      trocar({ ...retrato, referencias: new Map(retrato.referencias).set(projetoId, referencias) });
    },
  };
}

/** Os servidores que atendem a linguagem (do protocolo) no projeto. */
export function servidoresDaLinguagem(retrato: RetratoDaLinguagem, projetoId: string, linguagem: string): readonly ServidorDeLinguagem[] {
  return (retrato.porProjeto.get(projetoId)?.servidores ?? []).filter((servidor) => servidor.linguagens.includes(linguagem));
}

/**
 * O que a barra de status mostra do projeto (R-15.16): a soma dos problemas das abas abertas dele, e se algum servidor
 * dessas abas está fora de "pronto" (a contagem vira "—", R-15.6). `null` quando nenhuma aba do projeto tem inteligência.
 */
export function problemasDoProjeto(retrato: RetratoDaLinguagem, projetoId: string): { contagem: ContagemDeProblemas; pronta: boolean } | null {
  let erros = 0;
  let avisos = 0;
  let abas = 0;
  const estados: EstadoDoServidor[] = [];
  for (const aba of retrato.porAba.values()) {
    if (aba.projetoId !== projetoId) continue;
    abas++;
    erros += aba.problemas.erros;
    avisos += aba.problemas.avisos;
    estados.push(...servidoresDaLinguagem(retrato, projetoId, aba.linguagem).map((s) => s.estado));
  }
  if (abas === 0) return null;
  // Sem a lista de servidores ainda (o estado não chegou), a contagem também não vale.
  return { contagem: { erros, avisos }, pronta: estados.length > 0 && piorEstado(estados) === 'pronto' };
}

/** Um item da lista "Problemas", com a aba de onde veio. */
export interface ItemDaLista extends ProblemaListado {
  abaId: string;
  /** O relativo do arquivo, como na dica da aba (nunca o caminho absoluto, D-050). */
  arquivo: string;
}

const ORDEM_DAS_GRAVIDADES: Readonly<Record<GravidadeListada, number>> = { erro: 0, aviso: 1, informacao: 2 };
const comparador = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });

/**
 * A lista "Problemas" do projeto (R-15.16): os itens das abas abertas dele, erros antes de avisos (e informação por último),
 * depois por arquivo e linha. `arquivoDe` dá o relativo da aba; aba que já não existe no armazém fica de fora.
 */
export function listaDeProblemas(retrato: RetratoDaLinguagem, projetoId: string, arquivoDe: (abaId: string) => string | undefined): ItemDaLista[] {
  const lista: ItemDaLista[] = [];
  for (const [abaId, aba] of retrato.porAba) {
    if (aba.projetoId !== projetoId || aba.itens.length === 0) continue;
    const arquivo = arquivoDe(abaId);
    if (arquivo === undefined) continue;
    for (const item of aba.itens) lista.push({ ...item, abaId, arquivo });
  }
  return lista.sort(
    (a, b) =>
      ORDEM_DAS_GRAVIDADES[a.gravidade] - ORDEM_DAS_GRAVIDADES[b.gravidade] || comparador.compare(a.arquivo, b.arquivo) || a.linha - b.linha || a.coluna - b.coluna,
  );
}
