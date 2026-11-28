// D-283: a busca automática (`git fetch`) dos projetos abertos, a cada 5 min e quando o projeto vira o ativo, para a barra
// mostrar o que há para subir (↑) e para baixar (↓). Exceção à R-10.5 ("o Mimic não faz fetch"), pedida pelo Eduardo.
//
// Só em pasta confiável: no fetch o git obedece ao `.git/config` do repositório, que pode mandar executar comandos
// (`core.sshCommand`, `credential.helper`, `remote.*.uploadpack`). Em modo restrito a busca não roda; o botão "git fetch"
// do painel do git continua lá, no terminal, por escolha da pessoa.
//
// Sem pergunta de credencial (nem no terminal, nem janela do Git Credential Manager): sem credencial guardada, a busca só
// falha calada e tenta na próxima volta. Sem ganchos, sem manutenção automática, sem submódulos. Um fetch por vez, 60 s no
// máximo. Depois dele o leitor da branch percebe a mudança em `.git` sozinho (observação ou consulta).
import { execFile } from 'node:child_process';
import { registrar } from '../log/log';
import { ambienteDoGit, ARGUMENTOS_FIXOS } from './executor';

export const INTERVALO_DA_BUSCA_MS = 5 * 60_000;
export const LIMITE_DA_BUSCA_MS = 60_000;
/** Ao virar o ativo, busca de novo só se a última busca do projeto tem mais que isto. */
export const BUSCA_RECENTE_MS = 60_000;

export const ARGUMENTOS_DA_BUSCA: readonly string[] = [
  ...ARGUMENTOS_FIXOS,
  '-c',
  'gc.auto=0',
  '-c',
  'maintenance.auto=false',
  '-c',
  'credential.interactive=never',
  'fetch',
  '--quiet',
  '--no-recurse-submodules',
  '--no-write-fetch-head',
];

export interface ProjetoParaBuscar {
  id: string;
  raiz: string;
}

export interface DependenciasDaBusca {
  /** Os projetos abertos, disponíveis e confiáveis, com a raiz; o ativo primeiro. */
  projetos(): ProjetoParaBuscar[];
  ativo(): string | null;
  /** O `git.exe` (resolvido fora das pastas de projeto), ou `null`. */
  localizarGit(): Promise<string | null>;
  /** Roda o fetch; devolve o código de saída, ou `null` se não terminou. */
  buscar?: (git: string, raiz: string) => Promise<number | null>;
  agora?: () => number;
  agendar?: (tarefa: () => void, ms: number) => () => void;
}

export interface BuscaAutomatica {
  iniciar(): void;
  /** O projeto ativo mudou: busca já, se a última busca dele não é recente. */
  ativoMudou(): void;
  encerrar(): void;
}

function buscarDeVerdade(git: string, raiz: string): Promise<number | null> {
  return new Promise((resolver) => {
    const env = { ...ambienteDoGit(process.env, git), GCM_INTERACTIVE: 'never', GIT_ASKPASS: '', SSH_ASKPASS: '' };
    execFile(git, [...ARGUMENTOS_DA_BUSCA], { cwd: raiz, env, shell: false, windowsHide: true, timeout: LIMITE_DA_BUSCA_MS, killSignal: 'SIGKILL', maxBuffer: 256 * 1_024 }, (erro) => {
      if (!erro) return resolver(0);
      resolver(typeof erro.code === 'number' ? erro.code : null);
    });
  });
}

const agendarDeVerdade = (tarefa: () => void, ms: number): (() => void) => {
  const relogio = setTimeout(tarefa, ms);
  return () => clearTimeout(relogio);
};

export function criarBuscaAutomatica(deps: DependenciasDaBusca): BuscaAutomatica {
  const buscar = deps.buscar ?? buscarDeVerdade;
  const agora = deps.agora ?? (() => Date.now());
  const agendar = deps.agendar ?? agendarDeVerdade;
  const ultima = new Map<string, number>();
  let fila: Promise<void> = Promise.resolve();
  let cancelar: () => void = () => undefined;
  let encerrada = false;

  const buscarProjeto = (projeto: ProjetoParaBuscar): Promise<void> => {
    fila = fila.then(async () => {
      if (encerrada) return;
      ultima.set(projeto.id, agora());
      const git = await deps.localizarGit();
      if (git === null) return;
      const inicio = agora();
      const codigo = await buscar(git, projeto.raiz);
      registrar({ nivel: codigo === 0 ? 'info' : 'aviso', origem: 'git', codigo: 'git.busca', dados: { estado: codigo === null ? 'tempo-esgotado' : codigo, duracaoMs: agora() - inicio } });
    });
    return fila;
  };

  const volta = (): void => {
    if (encerrada) return;
    for (const projeto of deps.projetos()) void buscarProjeto(projeto);
    cancelar = agendar(volta, INTERVALO_DA_BUSCA_MS);
  };

  return {
    iniciar() {
      cancelar = agendar(volta, 10_000);
    },
    ativoMudou() {
      const id = deps.ativo();
      const projeto = deps.projetos().find((p) => p.id === id);
      if (!projeto) return;
      if (agora() - (ultima.get(projeto.id) ?? -Infinity) < BUSCA_RECENTE_MS) return;
      void buscarProjeto(projeto);
    },
    encerrar() {
      encerrada = true;
      cancelar();
    },
  };
}

/**
 * Liga a busca ao projeto ativo: cada troca do ativo dispara `ativoMudou`, direto, sem trocar conta do `gh` antes (F-17: a
 * conta é a da pasta do perfil, nunca uma troca global).
 */
export function seguirOAtivo(aoMudar: (fn: (visao: { ativoId: string | null }) => void) => unknown, busca: Pick<BuscaAutomatica, 'ativoMudou'>): void {
  let ativoDaBusca: string | null = null;
  aoMudar((visao) => {
    if (visao.ativoId === ativoDaBusca) return;
    ativoDaBusca = visao.ativoId;
    busca.ativoMudou();
  });
}
