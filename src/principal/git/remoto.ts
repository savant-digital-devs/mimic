// O remoto do projeto, para a PR do painel de contexto (R-16.7): lido pelo próprio leitor de git do Mimic — o mesmo executor
// da branch (sem shell, caminho absoluto, ambiente mínimo, 3 s, subcomandos de lista fechada) —, nunca pelo `gh`. Daqui saem
// só o dono e o nome do repositório, validados por lista fechada, e só quando o host é `github.com`; o endereço do remoto
// (que pode trazer credencial) não é guardado, não vai ao log e não atravessa nenhum canal. Também lista as branches locais,
// para limpar o vínculo de task de branch que não existe mais (R-16.1). Nunca rejeita.
import { branchAceita } from '../../compartilhado/contexto/contrato';
import { criarExecutorDoGit, type ExecutorDoGit } from './executor';
import { resolverGit } from './resolver-git';

/** Os hosts em que o Mimic procura PR (R-16.7). */
export const HOSTS_PERMITIDOS: readonly string[] = ['github.com'];

export type RemotoDoProjeto =
  /** `prefixo`: a pasta do projeto dentro do repositório, com `/` no fim (vazio quando o projeto é a raiz do repositório). */
  | { tipo: 'github'; dono: string; nome: string; prefixo: string }
  | { tipo: 'sem-remoto' }
  | { tipo: 'host-nao-permitido' }
  /** O git não respondeu, sumiu ou devolveu o que não se entende. */
  | { tipo: 'indisponivel' };

export interface LeitorDeRemoto {
  /** O repositório do GitHub da branch: o remoto do upstream dela, ou `origin`. */
  ler(raiz: string, pastasDeProjeto: readonly string[], branch: string): Promise<RemotoDoProjeto>;
  /** Os nomes das branches locais; `null` quando não deu para listar (aí nenhum vínculo é limpo). */
  branches(raiz: string, pastasDeProjeto: readonly string[]): Promise<string[] | null>;
}

const NOME_DE_REMOTO = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,63}$/;
const DONO = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const REPOSITORIO = /^[A-Za-z0-9._-]{1,100}$/;

/**
 * Host, dono e repositório do endereço de um remoto: `https://github.com/dono/repo(.git)`, `git@github.com:dono/repo.git`,
 * `ssh://git@github.com/dono/repo.git` e `git://`. Usuário e senha do endereço são descartados sem serem lidos. O que não
 * tiver uma dessas formas é `null` (vira "host não permitido": não dá para dizer que é o GitHub).
 */
export function partesDoRemoto(endereco: string): { host: string; dono: string; nome: string } | null {
  const texto = endereco.trim();
  const comEsquema = /^(?:https?|ssh|git):\/\/(?:[^@/\s]*@)?([^/:\s]+)(?::\d{1,5})?\/([^/\s]+)\/([^/\s]+?)\/?$/i.exec(texto);
  const curto = comEsquema ? null : /^(?:[^@/\s]+@)?([^/:\s]+):([^/\s]+)\/([^/\s]+?)\/?$/.exec(texto);
  const achado = comEsquema ?? curto;
  if (!achado) return null;
  const [, host = '', dono = '', bruto = ''] = achado;
  const nome = bruto.replace(/\.git$/i, '');
  if (!DONO.test(dono) || !REPOSITORIO.test(nome) || nome === '.' || nome === '..') return null;
  return { host: host.toLowerCase(), dono, nome };
}

export interface DependenciasDoRemoto {
  executar?: ExecutorDoGit;
  resolver?: (path: string, pastasDeProjeto: readonly string[]) => Promise<string | null>;
  path?: () => string;
}

const primeiraLinha = (saida: string): string => (saida.split('\n')[0] ?? '').replace(/\r$/, '');

export function criarLeitorDeRemoto(deps: DependenciasDoRemoto = {}): LeitorDeRemoto {
  const executar = deps.executar ?? criarExecutorDoGit();
  const resolver = deps.resolver ?? ((path, pastas) => resolverGit(path, pastas));
  const path = deps.path ?? (() => process.env.PATH ?? '');

  return {
    async ler(raiz, pastasDeProjeto, branch) {
      try {
        if (!branchAceita(branch)) return { tipo: 'indisponivel' };
        const git = await resolver(path(), pastasDeProjeto);
        if (git === null) return { tipo: 'indisponivel' };

        // O remoto do upstream da branch; sem upstream, `origin`.
        const upstream = await executar({ git, pasta: raiz, args: ['for-each-ref', '--format=%(upstream:remotename)', `refs/heads/${branch}`] });
        if (upstream.tipo !== 'saiu') return { tipo: 'indisponivel' };
        const doUpstream = upstream.codigo === 0 ? primeiraLinha(upstream.saida) : '';
        const remoto = NOME_DE_REMOTO.test(doUpstream) ? doUpstream : 'origin';

        const endereco = await executar({ git, pasta: raiz, args: ['config', '--get', `remote.${remoto}.url`] });
        if (endereco.tipo !== 'saiu') return { tipo: 'indisponivel' };
        // Código 1: a chave não existe (repositório sem esse remoto).
        const escrito = endereco.codigo === 0 ? primeiraLinha(endereco.saida) : '';
        if (escrito === '') return { tipo: 'sem-remoto' };
        const partes = partesDoRemoto(escrito);
        if (!partes || !HOSTS_PERMITIDOS.includes(partes.host)) return { tipo: 'host-nao-permitido' };

        // Onde a pasta do projeto fica dentro do repositório: os caminhos da PR são relativos à raiz dele.
        const prefixo = await executar({ git, pasta: raiz, args: ['rev-parse', '--show-prefix'] });
        if (prefixo.tipo !== 'saiu' || prefixo.codigo !== 0) return { tipo: 'indisponivel' };
        return { tipo: 'github', dono: partes.dono, nome: partes.nome, prefixo: primeiraLinha(prefixo.saida) };
      } catch {
        return { tipo: 'indisponivel' };
      }
    },

    async branches(raiz, pastasDeProjeto) {
      try {
        const git = await resolver(path(), pastasDeProjeto);
        if (git === null) return null;
        const resposta = await executar({ git, pasta: raiz, args: ['for-each-ref', '--format=%(refname)', 'refs/heads/'] });
        // Saída acima do teto do executor (repositório com milhares de branches) chega como falha: nada é limpo.
        if (resposta.tipo !== 'saiu' || resposta.codigo !== 0) return null;
        return resposta.saida
          .split('\n')
          .map((l) => l.replace(/\r$/, ''))
          .filter((l) => l.startsWith('refs/heads/'))
          .map((l) => l.slice('refs/heads/'.length));
      } catch {
        return null;
      }
    },
  };
}
