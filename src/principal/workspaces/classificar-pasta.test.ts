import { mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { pastaTemporaria } from '../../../testes/apoio/temporaria';
import type { ResultadoDaVerificacao } from '../arquivos/verificar-pasta';
import { classificarPasta, contemRepositorio, type ContextoDaClassificacao } from './classificar-pasta';

// R-17.7 e a mudança de R-01.4 (F-17): cada ramo da classificação com um contexto falso, e a busca rasa por repositório
// aninhado num disco temporário (junção de verdade, worktree, `node_modules`, pasta com ponto, profundidade 3).

const disponivel = (caminho: string): ResultadoDaVerificacao => ({ estado: 'disponivel', chave: caminho.toLowerCase(), exibicao: caminho, real: caminho });

function contexto(partes: { recusaSempre?: string; contemAberto?: string; raiz?: string; igual?: boolean; repositorios?: boolean; ilegivel?: boolean } = {}): ContextoDaClassificacao {
  return {
    verificar: (caminho) => Promise.resolve(partes.ilegivel ? { estado: 'indisponivel', codigo: 'NAO_ENCONTRADO' } : disponivel(caminho)),
    recusa: (_r, contemRecusa) => partes.recusaSempre ?? (contemRecusa ? (partes.contemAberto ?? null) : null),
    raizAberta: () => partes.raiz ?? null,
    igualAUmAberto: () => partes.igual ?? false,
    contemRepositorio: () => Promise.resolve(partes.repositorios ?? false),
  };
}

describe('classificarPasta (R-17.7)', () => {
  it('classificarPasta: cada ramo e a recusa de R-01.4 fora da procura', async () => {
    const c = (partes: Parameters<typeof contexto>[0]) => classificarPasta('C:\\codigo\\loja', contexto(partes));
    // Sem repositório dentro (ou repositório sem outros dentro): projeto.
    expect(await c({})).toEqual({ tipo: 'projeto' });
    // Contém repositórios: procura, mesmo contendo um projeto aberto (a recusa "contém" não vale aqui).
    expect(await c({ repositorios: true, contemAberto: 'contém o projeto api' })).toEqual({ tipo: 'procura' });
    // Fora da procura, "contém um projeto aberto" continua recusando.
    expect(await c({ contemAberto: 'contém o projeto api' })).toEqual({ tipo: 'recusa', motivo: 'contém o projeto api', exibicao: 'C:\\codigo\\loja' });
    // Raiz de disco, pasta de dados e "dentro de projeto aberto" recusam sempre, também com repositórios dentro.
    expect(await c({ recusaSempre: 'é a raiz de um disco', repositorios: true })).toEqual({ tipo: 'recusa', motivo: 'é a raiz de um disco', exibicao: 'C:\\codigo\\loja' });
    // Raiz de workspace aberto: o workspace, antes de olhar repositórios.
    expect(await c({ raiz: 'w1', repositorios: true, contemAberto: 'contém o projeto api' })).toEqual({ tipo: 'raiz-aberta', workspaceId: 'w1' });
    // A pasta de um projeto já aberto é projeto (ativa o existente, R-01.3), mesmo com repositórios dentro.
    expect(await c({ igual: true, repositorios: true })).toEqual({ tipo: 'projeto' });
    // Pasta que a sonda não lê.
    expect(await c({ ilegivel: true })).toEqual({ tipo: 'ilegivel', codigo: 'NAO_ENCONTRADO', exibicao: 'C:\\codigo\\loja' });
  });
});

describe('contemRepositorio (busca rasa, profundidade 2 de R-17.8)', () => {
  const base = pastaTemporaria('mimic-classificar-');
  afterAll(() => rmSync(base, { recursive: true, force: true }));
  let n = 0;
  const pasta = (...estrutura: string[]): string => {
    const raiz = join(base, `caso${++n}`);
    mkdirSync(raiz);
    for (const relativo of estrutura) mkdirSync(join(raiz, relativo), { recursive: true });
    return raiz;
  };

  it('acha repositório na profundidade 1 e 2; a própria pasta, a profundidade 3 e o .git arquivo (worktree) não contam', async () => {
    expect(await contemRepositorio(pasta('api/.git'))).toBe(true);
    expect(await contemRepositorio(pasta('dev/api/.git'))).toBe(true);
    expect(await contemRepositorio(pasta('.git', 'src'))).toBe(false);
    expect(await contemRepositorio(pasta('a/b/c/.git'))).toBe(false);
    const worktree = pasta('wt');
    writeFileSync(join(worktree, 'wt', '.git'), 'gitdir: C:/outro/.git/worktrees/wt');
    expect(await contemRepositorio(worktree)).toBe(false);
  });

  it('não entra em node_modules, .git, pastas com ponto nem junções', async () => {
    expect(await contemRepositorio(pasta('node_modules/pacote/.git'))).toBe(false);
    expect(await contemRepositorio(pasta('.worktrees/api/.git'))).toBe(false);
    const alvo = pasta('api/.git');
    const comJuncao = pasta('src');
    symlinkSync(join(alvo, 'api'), join(comJuncao, 'atalho'), 'junction');
    symlinkSync(alvo, join(comJuncao, 'atalho-raiz'), 'junction');
    expect(await contemRepositorio(comJuncao)).toBe(false);
  });

  it('para no teto de pastas olhadas e na pasta que não existe responde que não', async () => {
    const muitas = pasta(...Array.from({ length: 30 }, (_, i) => `p${String(i).padStart(2, '0')}`), 'zz/.git');
    expect(await contemRepositorio(muitas, { teto: 10 })).toBe(false);
    expect(await contemRepositorio(muitas)).toBe(true);
    expect(await contemRepositorio(join(base, 'nao-existe'))).toBe(false);
  });
});
