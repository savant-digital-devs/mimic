// D-278: a atualização pelo `gh` da pessoa (o mesmo executor das PRs, com as operações fixas do repositório do Mimic).
// Sem `gh` instalado ou sem login nele, a atualização diz isso e para; o Mimic nunca guarda token do GitHub.
// D-281, F-17: o repositório do Mimic é privado. Se a conta da pasta padrão do `gh` não o enxerga (404/403) ou não tem login,
// a atualização tenta a pasta do `gh` de cada perfil (sem trocar conta nenhuma) e lembra, enquanto o Mimic está aberto, a que
// funcionou; o download usa a mesma pasta. A verificação vai à fila de fundo e o download à fila do download do executor.
import { join } from 'node:path';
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

export interface DependenciasDoGhDaAtualizacao {
  executar: ExecutorDoGh;
  localizarGh(): Promise<ProgramaDoGh | null>;
  /** As pastas do `gh` a tentar: a padrão (`null`) primeiro e a de cada perfil. */
  pastasDosPerfis(): Array<string | null>;
  pastaDeDownload: string;
  prepararPasta(pasta: string): Promise<void>;
}

export function criarGhDaAtualizacao(deps: DependenciasDoGhDaAtualizacao) {
  /** A pasta que enxergou os lançamentos (`undefined`: nenhuma ainda; `null`: a padrão). */
  let pastaQueFunciona: string | null | undefined;

  /** A ordem das tentativas: a que funcionou da última vez (se ainda é de um perfil) e as outras, sem repetir. */
  function pastasParaTentar(): Array<string | null> {
    const pastas = deps.pastasDosPerfis();
    const ordem = pastaQueFunciona !== undefined && pastas.includes(pastaQueFunciona) ? [pastaQueFunciona, ...pastas] : pastas;
    return ordem.filter((pasta, i) => ordem.indexOf(pasta) === i);
  }

  return {
    async lancamentos(): Promise<RespostaDoGhParaAtualizacao> {
      const gh = await deps.localizarGh();
      if (gh === null) return { tipo: 'sem-gh' };
      let primeira: RespostaDoGhParaAtualizacao | null = null;
      let algumaSemAcesso = false;
      for (const pasta of pastasParaTentar()) {
        const resposta = traduzirResposta(await deps.executar(gh, { operacao: 'lancamentos-do-mimic' }, { pasta, fila: 'fundo' }));
        if (resposta.tipo === 'ok') {
          pastaQueFunciona = pasta;
          return resposta;
        }
        // Sem acesso ou sem login nesta pasta: tenta a próxima. Outra falha (sem gh, sem rede) vale para todas.
        if (resposta.tipo !== 'sem-acesso' && resposta.tipo !== 'sem-login') return resposta;
        if (resposta.tipo === 'sem-acesso') algumaSemAcesso = true;
        primeira ??= resposta;
      }
      return algumaSemAcesso ? { tipo: 'sem-acesso' } : (primeira ?? { tipo: 'sem-acesso' });
    },
    async baixar(lancamento: Lancamento): Promise<RespostaDoGhParaAtualizacao & { arquivo?: string }> {
      const gh = await deps.localizarGh();
      if (gh === null) return { tipo: 'sem-gh' };
      try {
        await deps.prepararPasta(deps.pastaDeDownload);
      } catch {
        return { tipo: 'falhou' };
      }
      const pasta = pastaQueFunciona !== undefined && deps.pastasDosPerfis().includes(pastaQueFunciona) ? pastaQueFunciona : null;
      const pedido = { operacao: 'baixar-do-mimic' as const, etiqueta: lancamento.etiqueta, arquivo: lancamento.arquivo, pasta: deps.pastaDeDownload };
      const resposta = traduzirResposta(await deps.executar(gh, pedido, { pasta, fila: 'download' }));
      return resposta.tipo === 'ok' ? { ...resposta, arquivo: join(deps.pastaDeDownload, lancamento.arquivo) } : resposta;
    },
  };
}
