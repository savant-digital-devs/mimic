// O que a interface sabe da inteligência de linguagem (R-15.6, R-15.16): o estado dos servidores de cada projeto, como o
// principal o publica, e a contagem de erros e avisos de cada aba com inteligência. Sem React e sem `window`. Quem alimenta é o
// gerente de linguagem (`gerente-de-linguagem.ts`); quem lê é a barra de status.
import { piorEstado, type EstadoDaLinguagem, type EstadoDoServidor, type ServidorDeLinguagem } from '../../compartilhado/linguagem/contrato';

export interface ContagemDeProblemas {
  erros: number;
  avisos: number;
}

export interface RetratoDaLinguagem {
  porProjeto: ReadonlyMap<string, EstadoDaLinguagem>;
  /** Por aba com inteligência: o id de linguagem do protocolo e os problemas publicados. */
  porAba: ReadonlyMap<string, { projetoId: string; linguagem: string; problemas: ContagemDeProblemas }>;
}

export interface LojaDaLinguagem {
  /** O retrato atual; o mesmo objeto enquanto nada muda (para `useSyncExternalStore`). */
  obter(): RetratoDaLinguagem;
  assinar(ouvinte: () => void): () => void;
  definirEstado(estado: EstadoDaLinguagem): void;
  /** A aba passou a ter inteligência (sem problemas ainda) ou recebeu problemas novos. */
  definirAba(abaId: string, projetoId: string, linguagem: string, problemas: ContagemDeProblemas): void;
  esquecerAba(abaId: string): void;
}

export function criarLojaDaLinguagem(): LojaDaLinguagem {
  let retrato: RetratoDaLinguagem = { porProjeto: new Map(), porAba: new Map() };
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
    definirAba(abaId, projetoId, linguagem, problemas) {
      const atual = retrato.porAba.get(abaId);
      if (atual && atual.linguagem === linguagem && atual.problemas.erros === problemas.erros && atual.problemas.avisos === problemas.avisos) return;
      trocar({ ...retrato, porAba: new Map(retrato.porAba).set(abaId, { projetoId, linguagem, problemas }) });
    },
    esquecerAba(abaId) {
      if (!retrato.porAba.has(abaId)) return;
      const porAba = new Map(retrato.porAba);
      porAba.delete(abaId);
      trocar({ ...retrato, porAba });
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
