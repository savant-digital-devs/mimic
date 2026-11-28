// D-278: a atualização pelo `gh` da pessoa (o mesmo executor das PRs, com as operações fixas do repositório do Mimic).
// Sem `gh` instalado ou sem login nele, a atualização diz isso e para; o Mimic nunca guarda token do GitHub.
// D-281: o repositório do Mimic é privado. Se a conta ativa do `gh` não o enxerga (404/403), a atualização tenta as outras
// contas logadas no `gh` e lembra, enquanto o Mimic está aberto, a que funcionou; o download usa a mesma conta.
import { join } from 'node:path';
import { lerContasDoGh } from '../github/contas-do-gh';
import type { ExecutorDoGh, ProgramaDoGh, RespostaDoGh } from '../github/executor-do-gh';
import type { Lancamento } from './lancamentos';
import type { RespostaDoGhParaAtualizacao } from './servico-de-atualizacao';

/** O `gh` respondeu, mas a conta não enxerga o repositório (privado para ela, ou sem permissão). */
export const semAcesso = (resposta: RespostaDoGh): boolean => resposta.tipo === 'saiu' && resposta.codigo !== 0 && /HTTP 40[34]|Not Found|Resource not accessible|release not found/i.test(resposta.erro);

/** `gh` sem login sai com código 4, ou diz para rodar `gh auth login`. */
export function traduzirResposta(resposta: RespostaDoGh): RespostaDoGhParaAtualizacao {
  if (resposta.tipo === 'nao-encontrado') return { tipo: 'sem-gh' };
  if (resposta.tipo !== 'saiu') return { tipo: 'falhou' };
  if (resposta.codigo === 0) return { tipo: 'ok', texto: resposta.saida };
  if (resposta.codigo === 4 || /gh auth login/i.test(resposta.erro)) return { tipo: 'sem-login' };
  if (semAcesso(resposta)) return { tipo: 'sem-acesso' };
  return { tipo: 'falhou' };
}

export function criarGhDaAtualizacao(executar: ExecutorDoGh, localizarGh: () => Promise<ProgramaDoGh | null>, pastaDeDownload: string, prepararPasta: (pasta: string) => Promise<void>) {
  /** A conta que enxergou os lançamentos (`undefined`: a ativa do `gh`). */
  let contaQueFunciona: string | undefined;

  /** A ordem das tentativas: a que funcionou da última vez, a ativa e as outras logadas. */
  async function contasParaTentar(gh: ProgramaDoGh): Promise<Array<string | undefined>> {
    const contas = lerContasDoGh(await executar(gh, { operacao: 'contas-do-gh' }));
    const outras = contas.filter((c) => !c.ativa && c.valida).map((c) => c.login);
    const ordem: Array<string | undefined> = [contaQueFunciona, undefined, ...outras];
    return ordem.filter((conta, i) => ordem.indexOf(conta) === i);
  }

  return {
    async lancamentos(): Promise<RespostaDoGhParaAtualizacao> {
      const gh = await localizarGh();
      if (gh === null) return { tipo: 'sem-gh' };
      const primeira = await executar(gh, { operacao: 'lancamentos-do-mimic' }, contaQueFunciona);
      if (!semAcesso(primeira)) return traduzirResposta(primeira);
      for (const conta of await contasParaTentar(gh)) {
        if (conta === contaQueFunciona) continue;
        const resposta = await executar(gh, { operacao: 'lancamentos-do-mimic' }, conta);
        if (semAcesso(resposta)) continue;
        if (resposta.tipo === 'saiu' && resposta.codigo === 0) contaQueFunciona = conta;
        return traduzirResposta(resposta);
      }
      return { tipo: 'sem-acesso' };
    },
    async baixar(lancamento: Lancamento): Promise<RespostaDoGhParaAtualizacao & { arquivo?: string }> {
      const gh = await localizarGh();
      if (gh === null) return { tipo: 'sem-gh' };
      try {
        await prepararPasta(pastaDeDownload);
      } catch {
        return { tipo: 'falhou' };
      }
      const resposta = traduzirResposta(await executar(gh, { operacao: 'baixar-do-mimic', etiqueta: lancamento.etiqueta, arquivo: lancamento.arquivo, pasta: pastaDeDownload }, contaQueFunciona));
      return resposta.tipo === 'ok' ? { ...resposta, arquivo: join(pastaDeDownload, lancamento.arquivo) } : resposta;
    },
  };
}
