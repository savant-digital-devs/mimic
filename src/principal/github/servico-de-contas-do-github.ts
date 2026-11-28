// D-281: as contas do GitHub no Mimic. São as contas logadas no `gh` (o Mimic não guarda credencial): listar, trocar a
// ativa, conectar uma nova pelo navegador e sair. Cada projeto pode ter a sua conta; ao ativar o projeto, o Mimic troca a
// conta ativa do `gh` por ela, e o `gh` (PRs, atualização) e o git que usa o `gh` como credencial passam a ser essa conta.
import type { EstadoDasContasDoGithub } from '../../compartilhado/canais-github';
import type { ArquivoDoGithubDosProjetos } from '../dados/github-dos-projetos';
import { registrar } from '../log/log';
import { lerContasDoGh, type ContaDoGh } from './contas-do-gh';
import type { ExecutorDoGh, ProgramaDoGh } from './executor-do-gh';
import { ENDERECO_DO_LOGIN, type AoLogin, type LoginEmAndamento } from './login-do-gh';

export interface DependenciasDasContasDoGithub {
  executar: ExecutorDoGh;
  localizarGh(): Promise<ProgramaDoGh | null>;
  arquivo: ArquivoDoGithubDosProjetos;
  iniciarLogin(gh: ProgramaDoGh, avisos: AoLogin): LoginEmAndamento;
  abrirNoNavegador(endereco: string): void;
}

export interface ServicoDeContasDoGithub {
  estado(): Promise<EstadoDasContasDoGithub>;
  trocar(login: string): Promise<void>;
  sair(login: string): Promise<void>;
  conectar(): Promise<void>;
  cancelar(): void;
  definirContaDoProjeto(projetoId: string, login: string | null): void;
  /** O projeto virou o ativo: troca a conta ativa do `gh` pela dele, se ele tem uma e ela não é a ativa. */
  projetoAtivado(projetoId: string | null): Promise<void>;
}

const MENSAGEM_DO_GH = (erro: string): string => erro.split('\n').find((l) => l.trim() !== '')?.trim().slice(0, 200) ?? 'O gh não respondeu.';

export function criarServicoDeContasDoGithub(deps: DependenciasDasContasDoGithub): ServicoDeContasDoGithub {
  let projetos = deps.arquivo.ler();
  let conectando: EstadoDasContasDoGithub['conectando'] = null;
  let login: LoginEmAndamento | null = null;
  let erro: string | null = null;

  async function contas(): Promise<{ gh: ProgramaDoGh | null; contas: ContaDoGh[] }> {
    const gh = await deps.localizarGh();
    if (gh === null) return { gh, contas: [] };
    return { gh, contas: lerContasDoGh(await deps.executar(gh, { operacao: 'contas-do-gh' })) };
  }

  async function rodar(operacao: 'trocar-conta-do-gh' | 'sair-da-conta-do-gh', alvo: string): Promise<boolean> {
    const gh = await deps.localizarGh();
    if (gh === null) {
      erro = 'O GitHub CLI (gh) não está instalado.';
      return false;
    }
    const resposta = await deps.executar(gh, { operacao, login: alvo });
    registrar({ nivel: 'info', origem: 'github', codigo: `github.${operacao}`, dados: { estado: resposta.tipo === 'saiu' ? resposta.codigo : resposta.tipo } });
    if (resposta.tipo === 'saiu' && resposta.codigo === 0) {
      erro = null;
      return true;
    }
    erro = resposta.tipo === 'saiu' ? MENSAGEM_DO_GH(resposta.erro) : 'O gh não respondeu.';
    return false;
  }

  const gravar = () => deps.arquivo.gravar(projetos);

  return {
    async estado() {
      const lidas = await contas();
      return { gh: lidas.gh === null ? 'sem-gh' : 'ok', contas: lidas.contas, projetos: { ...projetos }, conectando, erro };
    },
    async trocar(alvo) {
      await rodar('trocar-conta-do-gh', alvo);
    },
    async sair(alvo) {
      if (!(await rodar('sair-da-conta-do-gh', alvo))) return;
      const sobra = Object.entries(projetos).filter(([, l]) => l !== alvo);
      if (sobra.length !== Object.keys(projetos).length) {
        projetos = Object.fromEntries(sobra);
        gravar();
      }
    },
    async conectar() {
      if (login !== null) return;
      const gh = await deps.localizarGh();
      if (gh === null) {
        erro = 'O GitHub CLI (gh) não está instalado.';
        return;
      }
      erro = null;
      conectando = { codigo: '', endereco: ENDERECO_DO_LOGIN };
      login = deps.iniciarLogin(gh, {
        aoCodigo(codigo) {
          conectando = { codigo, endereco: ENDERECO_DO_LOGIN };
          deps.abrirNoNavegador(ENDERECO_DO_LOGIN);
        },
        aoTerminar(resultado) {
          registrar({ nivel: 'info', origem: 'github', codigo: 'github.login', dados: { estado: resultado } });
          login = null;
          conectando = null;
          if (resultado === 'falhou') erro = 'O login no GitHub não terminou. Tente de novo.';
        },
      });
    },
    cancelar() {
      login?.cancelar();
    },
    definirContaDoProjeto(projetoId, alvo) {
      if (alvo === null) delete projetos[projetoId];
      else projetos[projetoId] = alvo;
      projetos = { ...projetos };
      gravar();
    },
    async projetoAtivado(projetoId) {
      const alvo = projetoId === null ? undefined : projetos[projetoId];
      if (alvo === undefined) return;
      const lidas = await contas();
      const conta = lidas.contas.find((c) => c.login === alvo);
      if (!conta || conta.ativa) return;
      await rodar('trocar-conta-do-gh', alvo);
    },
  };
}
