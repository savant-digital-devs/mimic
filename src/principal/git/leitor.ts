// Leitor do estado git de uma pasta de projeto (F-10, D-052), atrás de interface própria e com as bordas injetadas (o
// executor, o resolvedor do `git.exe` e a leitura de disco), para os testes trocarem cada uma. Só lê referências: de três a
// quatro execuções do git por leitura, todas de subcomandos da lista fechada do executor, mais a existência de três entradas
// na pasta do git. Vale para worktree e para projeto em subpasta de repositório (o git resolve a pasta dele a partir da pasta
// de trabalho). Nunca rejeita: o que der errado vira `sem git`, `git não encontrado` ou `git indisponível` com um motivo de
// lista fechada — nenhum texto do git nem caminho absoluto sai daqui para a interface, e o log leva só códigos.
import { isAbsolute, relative, resolve } from 'node:path';
import { LIMITE_DE_COMMITS, LIMITE_DO_NOME_DE_BRANCH, TAMANHO_DO_HASH_CURTO, type EstadoDoGit, type MotivoDoGitIndisponivel } from '../../compartilhado/git/estado';
import type { Resultado } from '../../compartilhado/erros';
import { lerSinaisDoGit, temEntradaDoGit, type SinaisDoGit } from '../arquivos/sinais-do-git';
import { registrar, registrarErro } from '../log/log';
import { criarExecutorDoGit, type ExecutorDoGit, type SubcomandoDoGit } from './executor';
import { resolverGit } from './resolver-git';

export interface LeituraDoGit {
  estado: EstadoDoGit;
  /**
   * As pastas do git a observar (absolutas): a comum e a do worktree quando uma não contém a outra. Vazia quando não há
   * repositório reconhecido.
   */
  pastas: string[];
}

export interface LeitorDeGit {
  /** Lê o estado da pasta `raiz`. `pastasDeProjeto` são as pastas dos projetos abertos, que o resolvedor do git ignora no PATH. */
  ler(raiz: string, pastasDeProjeto: readonly string[], sinal?: AbortSignal): Promise<LeituraDoGit>;
}

export interface DependenciasDoLeitor {
  executar?: ExecutorDoGit;
  resolver?: (path: string, pastasDeProjeto: readonly string[]) => Promise<string | null>;
  /** O PATH do sistema no momento da leitura (padrão: o do processo do Mimic). */
  path?: () => string;
  sinais?: (pastaDoGit: string) => Promise<Resultado<SinaisDoGit>>;
  temEntradaDoGit?: (raiz: string) => Promise<boolean>;
}

const CABECAS = 'refs/heads/';
const FORMATO_DAS_REFERENCIAS = '--format=%(refname)%00%(upstream)%00%(upstream:track,nobracket)';
const HASH = /^[0-9a-f]+$/;

/** Interrompe a leitura com o estado final (git que não respondeu, sumiu ou devolveu o que não se entende). */
class Interrompida {
  constructor(readonly estado: EstadoDoGit) {}
}

const indisponivel = (motivo: MotivoDoGitIndisponivel): EstadoDoGit => ({ tipo: 'indisponivel', motivo });

const linhasDe = (saida: string): string[] =>
  saida
    .split('\n')
    .map((linha) => linha.replace(/\r$/, ''))
    .filter((linha) => linha !== '');

const dentroDe = (pasta: string, raiz: string): boolean => {
  const relativo = relative(raiz.toLowerCase(), pasta.toLowerCase());
  return relativo === '' || (!relativo.startsWith('..') && !isAbsolute(relativo));
};

/** A comum e a do worktree, sem repetir e sem a que já fica dentro da outra (a assinatura é recursiva). */
function pastasAObservar(doWorktree: string, comum: string): string[] {
  if (dentroDe(doWorktree, comum)) return [comum];
  if (dentroDe(comum, doWorktree)) return [doWorktree];
  return [comum, doWorktree];
}

const nomeValido = (nome: string): boolean => nome !== '' && nome.length <= LIMITE_DO_NOME_DE_BRANCH;

/** `ahead 2, behind 1`, `ahead 2`, `behind 1` ou vazio (em dia); outro texto não se entende (`null`). */
function contagens(acompanhamento: string): { aEnviar: number; aPuxar: number } | null {
  if (acompanhamento === '') return { aEnviar: 0, aPuxar: 0 };
  const lido = /^(?:ahead (\d+))?(?:, )?(?:behind (\d+))?$/.exec(acompanhamento);
  if (!lido) return null;
  const [aEnviar, aPuxar] = [Number(lido[1] ?? 0), Number(lido[2] ?? 0)];
  return aEnviar <= LIMITE_DE_COMMITS && aPuxar <= LIMITE_DE_COMMITS ? { aEnviar, aPuxar } : null;
}

export function criarLeitorDeGit(deps: DependenciasDoLeitor = {}): LeitorDeGit {
  const executar = deps.executar ?? criarExecutorDoGit();
  const resolver = deps.resolver ?? ((path, pastas) => resolverGit(path, pastas));
  const path = deps.path ?? (() => process.env.PATH ?? '');
  const sinais = deps.sinais ?? ((pasta) => lerSinaisDoGit(pasta));
  const temEntrada = deps.temEntradaDoGit ?? ((raiz) => temEntradaDoGit(raiz));

  const lerAgora = async (raiz: string, pastasDeProjeto: readonly string[], sinal: AbortSignal | undefined): Promise<LeituraDoGit> => {
    const git = await resolver(path(), pastasDeProjeto);
    if (git === null) return { estado: { tipo: 'git-nao-encontrado' }, pastas: [] };

    /** Roda um subcomando; o que não é "o git respondeu" interrompe a leitura com o estado correspondente. */
    const rodar = async (...args: [SubcomandoDoGit, ...string[]]): Promise<{ codigo: number; saida: string; erro: string }> => {
      const resposta = await executar(sinal ? { git, pasta: raiz, args, sinal } : { git, pasta: raiz, args });
      if (resposta.tipo === 'saiu') return resposta;
      if (resposta.tipo === 'nao-encontrado') throw new Interrompida({ tipo: 'git-nao-encontrado' });
      throw new Interrompida(indisponivel(resposta.tipo === 'tempo-esgotado' ? 'tempo-esgotado' : 'inesperado'));
    };
    const corrompido = (operacao: string): Interrompida => {
      registrar({ nivel: 'aviso', origem: 'git', codigo: 'git.leitura_falhou', dados: { operacao, estado: 'corrompido' } });
      return new Interrompida(indisponivel('corrompido'));
    };

    // 1. A pasta do git do worktree e a comum. É também o que diz se há repositório.
    // As duas absolutas e pelo caminho real (`--path-format`, git 2.31 ou mais novo): relativas, a comum viria pela pasta de
    // trabalho como o Mimic a escreve (nome curto, junção) e deixaria de casar com a do worktree.
    // `--show-prefix` vem por último: vazio (linha em branco, que `linhasDe` descarta) na raiz do repositório.
    const pastasDoGit = await rodar('rev-parse', '--path-format=absolute', '--git-dir', '--git-common-dir', '--show-prefix');
    if (pastasDoGit.codigo !== 0) {
      if (/dubious ownership|safe\.directory/i.test(pastasDoGit.erro)) return { estado: indisponivel('dono-duvidoso'), pastas: [] };
      // "Não é repositório" com um `.git` na pasta do projeto é repositório que o git não reconhece: corrompido (CA-C.14).
      if (/not a git repository/i.test(pastasDoGit.erro) && !(await temEntrada(raiz))) return { estado: { tipo: 'sem-git' }, pastas: [] };
      throw corrompido('rev-parse');
    }
    const [linhaDoWorktree, linhaDaComum, prefixo = ''] = linhasDe(pastasDoGit.saida);
    // Git antigo demais não conhece `--path-format` e devolve outra coisa: sem as duas pastas absolutas, não há o que ler.
    if (linhaDoWorktree === undefined || linhaDaComum === undefined || !isAbsolute(linhaDoWorktree) || !isAbsolute(linhaDaComum)) throw corrompido('rev-parse');
    const doWorktree = resolve(linhaDoWorktree);
    const pastas = pastasAObservar(doWorktree, resolve(linhaDaComum));

    // D-284: projeto em subpasta de repositório só é desse repositório se a subpasta está no último commit dele (a pasta de
    // um monorepo). Uma pasta que o repositório de cima nem acompanha (um `git init` antigo na pasta do usuário, o projeto
    // ignorado no repositório de outro) é "sem git": mostrar a branch de lá parecia a barra travada no projeto anterior.
    if (prefixo !== '' && (await rodar('rev-parse', '-q', '--verify', 'HEAD:./')).codigo !== 0) return { estado: { tipo: 'sem-git' }, pastas: [] };

    try {
      // 2. Rebase ou merge em andamento: três entradas na pasta do git, lidas do disco (prazo estourado conta como não haver).
      const lidos = await sinais(doWorktree);
      const emAndamento: SinaisDoGit = lidos.ok ? lidos.valor : { rebase: false, merge: false, cabecaDoRebase: null };

      // 3. A branch. Sem `--short`: o nome curto fica ambíguo quando há tag de mesmo nome; o prefixo sai aqui.
      const cabeca = await rodar('symbolic-ref', '-q', 'HEAD');
      const referencia = cabeca.codigo === 0 ? (linhasDe(cabeca.saida)[0] ?? '') : '';
      if (cabeca.codigo !== 0 && cabeca.codigo !== 1) throw corrompido('symbolic-ref');
      const branch = referencia.startsWith(CABECAS) ? referencia.slice(CABECAS.length) : referencia;
      if (referencia !== '' && !nomeValido(branch)) throw corrompido('symbolic-ref');

      /** O hash curto do HEAD (destacado, ou no meio de um rebase sem `head-name`). */
      const hashCurto = async (): Promise<string> => {
        const curto = await rodar('rev-parse', `--short=${TAMANHO_DO_HASH_CURTO}`, 'HEAD');
        const hash = linhasDe(curto.saida)[0] ?? '';
        if (curto.codigo !== 0 || hash.length < TAMANHO_DO_HASH_CURTO || hash.length > 64 || !HASH.test(hash)) throw corrompido('rev-parse-short');
        return hash;
      };

      if (emAndamento.rebase) {
        // Durante o rebase o HEAD fica destacado; a branch em rebase está em `head-name`.
        const daCabeca = emAndamento.cabecaDoRebase?.startsWith(CABECAS) ? emAndamento.cabecaDoRebase.slice(CABECAS.length) : '';
        const nome = nomeValido(daCabeca) ? daCabeca : referencia !== '' ? branch : await hashCurto();
        return { estado: { tipo: 'rebase', nome }, pastas };
      }
      if (referencia === '') {
        const hash = await hashCurto();
        return { estado: emAndamento.merge ? { tipo: 'merge', nome: hash } : { tipo: 'head-destacado', hash }, pastas };
      }

      // 4. A branch tem commit? (Branch recém-criada por `git init` ou `checkout --orphan` ainda não aponta para nada.)
      const temCommit = await rodar('rev-parse', '-q', '--verify', 'HEAD');
      if (temCommit.codigo !== 0) return { estado: { tipo: 'sem-commits', nome: branch }, pastas };
      if (emAndamento.merge) return { estado: { tipo: 'merge', nome: branch }, pastas };
      // HEAD simbólico fora de `refs/heads/` (raro): não há upstream a consultar.
      if (!referencia.startsWith(CABECAS)) return { estado: { tipo: 'so-local', nome: branch }, pastas };

      // 5. O upstream e a distância até ele, segundo o último fetch (o Mimic não faz fetch, R-10.5).
      const referencias = await rodar('for-each-ref', FORMATO_DAS_REFERENCIAS, referencia);
      if (referencias.codigo !== 0) throw corrompido('for-each-ref');
      const linha = linhasDe(referencias.saida)
        .map((l) => l.split('\0'))
        .find((campos) => campos[0] === referencia);
      if (!linha) throw corrompido('for-each-ref');
      const [, upstream = '', acompanhamento = ''] = linha;
      if (upstream === '') return { estado: { tipo: 'so-local', nome: branch }, pastas };
      if (acompanhamento === 'gone') return { estado: { tipo: 'remoto-apagado', nome: branch }, pastas };
      const distancia = contagens(acompanhamento);
      if (!distancia) throw corrompido('for-each-ref');
      return { estado: { tipo: 'branch', nome: branch, ...distancia }, pastas };
    } catch (erro) {
      // A pasta do git já é conhecida: o estado de erro vai com ela, para a observação continuar e a próxima mudança reler.
      if (erro instanceof Interrompida) return { estado: erro.estado, pastas };
      throw erro;
    }
  };

  return {
    async ler(raiz, pastasDeProjeto, sinal) {
      try {
        return await lerAgora(raiz, pastasDeProjeto, sinal);
      } catch (erro) {
        if (erro instanceof Interrompida) return { estado: erro.estado, pastas: [] };
        registrarErro('git', 'git.leitura', erro);
        return { estado: indisponivel('inesperado'), pastas: [] };
      }
    },
  };
}
