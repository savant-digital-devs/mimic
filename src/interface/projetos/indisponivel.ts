// O que a área principal do projeto ativo indisponível mostra (R-01.11, CA-01.5; plano 03, tarefa 14). Puro: sem DOM.
import { motivoDe } from '../../compartilhado/erros';
import type { ProjetoNaBarra } from '../../compartilhado/projetos/visao';
import { LOCALIZAR_PASTA, pastaIndisponivel, REMOVER_DA_LISTA, TENTAR_DE_NOVO } from '../../compartilhado/textos';

export type AcaoDoIndisponivel = 'tentar' | 'localizar' | 'remover';

export interface ConteudoDoIndisponivel {
  /** "A pasta <caminho> não está disponível: <motivo>" (R-01.11). */
  mensagem: string;
  /** Na ordem do mockup; a principal ("Tentar de novo") leva o destaque e o foco inicial da área. */
  acoes: Array<{ acao: AcaoDoIndisponivel; rotulo: string; principal: boolean }>;
}

/**
 * O motivo é o que o principal publicou (sempre um da lista da spec, por `motivoDe`); sem ele, o "erro inesperado" da mesma
 * lista, para a mensagem nunca terminar em vazio.
 */
export function conteudoDoIndisponivel(projeto: Pick<ProjetoNaBarra, 'caminho' | 'motivo'>): ConteudoDoIndisponivel {
  return {
    mensagem: pastaIndisponivel(projeto.caminho, projeto.motivo ?? motivoDe('INESPERADO')),
    acoes: [
      { acao: 'tentar', rotulo: TENTAR_DE_NOVO, principal: true },
      { acao: 'localizar', rotulo: LOCALIZAR_PASTA, principal: false },
      { acao: 'remover', rotulo: REMOVER_DA_LISTA, principal: false },
    ],
  };
}
