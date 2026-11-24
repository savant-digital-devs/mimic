// Leitor dos detalhes git do menu da branch (D-258): branches e arquivos alterados, pelos subcomandos da lista fechada do
// executor (`for-each-ref`, `symbolic-ref` e `status` na forma de máquina). Nunca rejeita: sem git ou sem repositório, `null`.
import { LIMITE_DE_ALTERACOES, LIMITE_DE_BRANCHES, LIMITE_DO_CAMINHO, type AlteracaoDoGit, type DetalhesDoGit, type EstadoDaAlteracao } from '../../compartilhado/git/detalhes';
import { criarExecutorDoGit, FORMA_DO_STATUS, type ExecutorDoGit, type SubcomandoDoGit } from './executor';
import { resolverGit } from './resolver-git';

export interface LeitorDeDetalhes {
  ler(raiz: string, pastasDeProjeto: readonly string[]): Promise<DetalhesDoGit | null>;
}

export interface DependenciasDosDetalhes {
  executar?: ExecutorDoGit;
  resolver?: (path: string, pastasDeProjeto: readonly string[]) => Promise<string | null>;
  path?: () => string;
}

const linhas = (saida: string): string[] =>
  saida
    .split('\n')
    .map((l) => l.replace(/\r$/, ''))
    .filter((l) => l !== '');

/** O estado de uma entrada do `status --porcelain=v1`: X é o índice, Y a pasta de trabalho. `null`: ignorado. */
export function estadoDaEntrada(x: string, y: string): { estado: EstadoDaAlteracao; preparado: boolean } | null {
  if (x === '?' && y === '?') return { estado: 'nao-rastreado', preparado: false };
  if (x === '!' && y === '!') return null;
  if (x === 'U' || y === 'U' || (x === 'A' && y === 'A') || (x === 'D' && y === 'D')) return { estado: 'conflito', preparado: false };
  const preparado = x !== ' ';
  const letra = preparado ? x : y;
  const estado: EstadoDaAlteracao = letra === 'A' ? 'adicionado' : letra === 'D' ? 'apagado' : letra === 'R' || letra === 'C' ? 'renomeado' : 'modificado';
  return { estado, preparado };
}

/** As entradas do `status --porcelain=v1 -z`: `XY caminho\0`; o renomeado ou copiado traz o caminho antigo na parte seguinte. */
export function lerStatus(saida: string): { alteracoes: AlteracaoDoGit[]; alem: number } {
  const partes = saida.split('\0');
  const alteracoes: AlteracaoDoGit[] = [];
  let total = 0;
  for (let i = 0; i < partes.length; i++) {
    const entrada = partes[i] ?? '';
    if (entrada.length < 4) continue;
    const x = entrada[0] ?? ' ';
    const y = entrada[1] ?? ' ';
    const caminho = entrada.slice(3);
    if (x === 'R' || x === 'C') i++;
    const lido = estadoDaEntrada(x, y);
    if (!lido || caminho.length > LIMITE_DO_CAMINHO) continue;
    total++;
    if (alteracoes.length < LIMITE_DE_ALTERACOES) alteracoes.push({ caminho, ...lido });
  }
  return { alteracoes, alem: total - alteracoes.length };
}

/** As branches da saída de `for-each-ref --format=%(refname)`: locais e do remoto, sem o `HEAD` simbólico do remoto. */
export function lerReferencias(saida: string): { locais: string[]; remotas: string[] } {
  const locais: string[] = [];
  const remotas: string[] = [];
  for (const linha of linhas(saida)) {
    if (linha.length > LIMITE_DO_CAMINHO) continue;
    if (linha.startsWith('refs/heads/')) {
      if (locais.length < LIMITE_DE_BRANCHES) locais.push(linha.slice('refs/heads/'.length));
    } else if (linha.startsWith('refs/remotes/') && !linha.endsWith('/HEAD')) {
      if (remotas.length < LIMITE_DE_BRANCHES) remotas.push(linha.slice('refs/remotes/'.length));
    }
  }
  return { locais, remotas };
}

export function criarLeitorDeDetalhes(deps: DependenciasDosDetalhes = {}): LeitorDeDetalhes {
  const executar = deps.executar ?? criarExecutorDoGit();
  const resolver = deps.resolver ?? ((path, pastas) => resolverGit(path, pastas));
  const path = deps.path ?? (() => process.env.PATH ?? '');

  return {
    async ler(raiz, pastasDeProjeto) {
      try {
        const git = await resolver(path(), pastasDeProjeto);
        if (git === null) return null;
        const [referencias, status, cabeca] = await Promise.all([
          executar({ git, pasta: raiz, args: ['for-each-ref', '--format=%(refname)', 'refs/heads/', 'refs/remotes/'] }),
          executar({ git, pasta: raiz, args: FORMA_DO_STATUS as unknown as readonly [SubcomandoDoGit, ...string[]] }),
          executar({ git, pasta: raiz, args: ['symbolic-ref', '--quiet', '--short', 'HEAD'] }),
        ]);
        if (referencias.tipo !== 'saiu' || referencias.codigo !== 0) return null;
        const { locais, remotas } = lerReferencias(referencias.saida);
        const { alteracoes, alem } = status.tipo === 'saiu' && status.codigo === 0 ? lerStatus(status.saida) : { alteracoes: [], alem: 0 };
        const atual = cabeca.tipo === 'saiu' && cabeca.codigo === 0 ? (linhas(cabeca.saida)[0] ?? null) : null;
        return { atual, locais, remotas, alteracoes, alem };
      } catch {
        return null;
      }
    },
  };
}
