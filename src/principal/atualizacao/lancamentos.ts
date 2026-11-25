// D-278: o que a lista de lançamentos do GitHub diz sobre a atualização. Puro e tolerante: lançamento sem o zip do Windows,
// sem SHA-256 ou com nome fora do padrão é ignorado.
import { ARQUIVO_DA_VERSAO, ETIQUETA_DE_VERSAO } from '../github/executor-do-gh';

export interface Lancamento {
  etiqueta: string;
  /** A etiqueta sem o "v": "0.17.0-alpha.2". */
  versao: string;
  publicadoEm: number;
  arquivo: string;
  tamanho: number;
  /** O SHA-256 do zip, em hexadecimal minúsculo, como o GitHub publica. */
  sha256: string;
  /** O commit curto do nome do zip. */
  commit: string;
}

const objeto = (valor: unknown): Record<string, unknown> | null => (typeof valor === 'object' && valor !== null && !Array.isArray(valor) ? (valor as Record<string, unknown>) : null);

/** Os lançamentos com o zip do Windows, do mais novo para o mais antigo. Rascunhos ficam de fora; os alpha entram (D-278). */
export function lerLancamentos(corpo: unknown): Lancamento[] {
  if (!Array.isArray(corpo)) return [];
  const lista: Lancamento[] = [];
  for (const item of corpo) {
    const lancamento = objeto(item);
    if (lancamento === null || lancamento.draft === true) continue;
    const etiqueta = lancamento.tag_name;
    const publicadoEm = typeof lancamento.published_at === 'string' ? Date.parse(lancamento.published_at) : Number.NaN;
    if (typeof etiqueta !== 'string' || !ETIQUETA_DE_VERSAO.test(etiqueta) || !Number.isFinite(publicadoEm)) continue;
    const arquivos = Array.isArray(lancamento.assets) ? lancamento.assets.map(objeto) : [];
    for (const arquivo of arquivos) {
      const nome = arquivo?.name;
      const digest = arquivo?.digest;
      const tamanho = arquivo?.size;
      if (typeof nome !== 'string' || !ARQUIVO_DA_VERSAO.test(nome) || typeof digest !== 'string' || typeof tamanho !== 'number') continue;
      const sha256 = /^sha256:([0-9a-f]{64})$/i.exec(digest)?.[1]?.toLowerCase();
      const commit = /-([0-9a-f]{7,40})-windows-x64\.zip$/.exec(nome)?.[1];
      if (!sha256 || !commit) continue;
      lista.push({ etiqueta, versao: etiqueta.slice(1), publicadoEm, arquivo: nome, tamanho, sha256, commit });
      break;
    }
  }
  return lista.sort((a, b) => b.publicadoEm - a.publicadoEm);
}

/**
 * A versão para instalar, ou `null`. Só oferece o lançamento mais novo, e só se este Mimic é um lançamento mais antigo da
 * lista: um build que não saiu de lançamento nenhum (desenvolvimento, commit sem lançamento) nunca é trocado, para não
 * voltar para trás.
 */
export function escolherAtualizacao(lancamentos: readonly Lancamento[], meuCommit: string): Lancamento | null {
  if (meuCommit.length < 7) return null;
  const meu = lancamentos.findIndex((l) => meuCommit.startsWith(l.commit));
  return meu > 0 ? (lancamentos[0] ?? null) : null;
}

/** O lançamento deste Mimic, para mostrar a versão atual. */
export const meuLancamento = (lancamentos: readonly Lancamento[], meuCommit: string): Lancamento | null =>
  meuCommit.length < 7 ? null : (lancamentos.find((l) => meuCommit.startsWith(l.commit)) ?? null);
