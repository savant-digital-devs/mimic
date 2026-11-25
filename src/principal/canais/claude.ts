// Canais das personas e skills do Claude Code (D-271) sobre `arquivos/arquivos-do-claude.ts`. A raiz do projeto vem do serviço
// de projetos; a pasta global do Claude vem do principal (no artefato de teste, uma pasta própria dentro dos dados).
import { join } from 'node:path';
import { claudeApagar, claudeGravar, claudeListar } from '../../compartilhado/canais-claude';
import { falha, ok, type Resultado } from '../../compartilhado/erros';
import { apagarArquivoDoClaude, gravarArquivoDoClaude, listarArquivosDoClaude } from '../arquivos/arquivos-do-claude';
import type { Registro } from './registrar';

export interface DependenciasDosCanaisDoClaude {
  /** A pasta `.claude` global (a de `~/.claude`). */
  pastaGlobal(): string;
  raizDe(projetoId: string): string | null;
  existe(projetoId: string): boolean;
  confiavel(projetoId: string): boolean;
}

export function instalarIpcDoClaude(registro: Registro, deps: DependenciasDosCanaisDoClaude): void {
  /** A pasta `.claude` e o limite (raiz do projeto, ou `null` na global) de um pedido de escrita. */
  function destino(projetoId: string | null, escopo: 'global' | 'projeto'): Resultado<{ pasta: string; limite: string | null }> {
    if (projetoId !== null && !deps.existe(projetoId)) return falha('NAO_ENCONTRADO');
    if (escopo === 'global') return ok({ pasta: deps.pastaGlobal(), limite: null });
    if (projetoId === null) return falha('ENTRADA_INVALIDA', 'Escolha o projeto para gravar na pasta dele.');
    const raiz = deps.raizDe(projetoId);
    if (raiz === null) return falha('UNIDADE_INDISPONIVEL');
    if (!deps.confiavel(projetoId)) return falha('ACESSO_NEGADO', 'Só dá para mudar a pasta .claude de um projeto confiável.');
    return ok({ pasta: join(raiz, '.claude'), limite: raiz });
  }

  registro.registrarCanal(claudeListar, async ({ projetoId, tipo }) => {
    if (projetoId !== null && !deps.existe(projetoId)) return falha('NAO_ENCONTRADO');
    const globais = await listarArquivosDoClaude(deps.pastaGlobal(), null, tipo, 'global');
    const raiz = projetoId === null ? null : deps.raizDe(projetoId);
    const doProjeto = raiz === null ? [] : await listarArquivosDoClaude(join(raiz, '.claude'), raiz, tipo, 'projeto');
    return ok({ itens: [...doProjeto, ...globais] });
  });

  registro.registrarCanal(claudeGravar, async ({ projetoId, tipo, escopo, nome, texto }) => {
    const alvo = destino(projetoId, escopo);
    if (!alvo.ok) return alvo;
    return gravarArquivoDoClaude(alvo.valor.pasta, alvo.valor.limite, tipo, nome, texto);
  });

  registro.registrarCanal(claudeApagar, async ({ projetoId, tipo, escopo, nome }) => {
    const alvo = destino(projetoId, escopo);
    if (!alvo.ok) return alvo;
    return apagarArquivoDoClaude(alvo.valor.pasta, alvo.valor.limite, tipo, nome);
  });
}
