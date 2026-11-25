// D-278: a atualização pelo `gh` da pessoa (o mesmo executor das PRs, com as duas operações fixas do repositório do Mimic).
// Sem `gh` instalado ou sem login nele, a atualização diz isso e para; o Mimic nunca guarda token do GitHub.
import { join } from 'node:path';
import type { ExecutorDoGh, RespostaDoGh } from '../github/executor-do-gh';
import type { Lancamento } from './lancamentos';
import type { RespostaDoGhParaAtualizacao } from './servico-de-atualizacao';

/** `gh` sem login sai com código 4, ou diz para rodar `gh auth login`. */
export function traduzirResposta(resposta: RespostaDoGh): RespostaDoGhParaAtualizacao {
  if (resposta.tipo === 'nao-encontrado') return { tipo: 'sem-gh' };
  if (resposta.tipo !== 'saiu') return { tipo: 'falhou' };
  if (resposta.codigo === 0) return { tipo: 'ok', texto: resposta.saida };
  if (resposta.codigo === 4 || /gh auth login/i.test(resposta.erro)) return { tipo: 'sem-login' };
  return { tipo: 'falhou' };
}

export function criarGhDaAtualizacao(executar: ExecutorDoGh, localizarGh: () => Promise<string | null>, pastaDeDownload: string, prepararPasta: (pasta: string) => Promise<void>) {
  return {
    async lancamentos(): Promise<RespostaDoGhParaAtualizacao> {
      const gh = await localizarGh();
      if (gh === null) return { tipo: 'sem-gh' };
      return traduzirResposta(await executar(gh, { operacao: 'lancamentos-do-mimic' }));
    },
    async baixar(lancamento: Lancamento): Promise<RespostaDoGhParaAtualizacao & { arquivo?: string }> {
      const gh = await localizarGh();
      if (gh === null) return { tipo: 'sem-gh' };
      try {
        await prepararPasta(pastaDeDownload);
      } catch {
        return { tipo: 'falhou' };
      }
      const resposta = traduzirResposta(await executar(gh, { operacao: 'baixar-do-mimic', etiqueta: lancamento.etiqueta, arquivo: lancamento.arquivo, pasta: pastaDeDownload }));
      return resposta.tipo === 'ok' ? { ...resposta, arquivo: join(pastaDeDownload, lancamento.arquivo) } : resposta;
    },
  };
}
