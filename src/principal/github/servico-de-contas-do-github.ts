// D-281, F-17: as contas do GitHub no Mimic. São as contas logadas no `gh` (o Mimic não guarda credencial), agrupadas pela
// pasta do `gh`: a padrão e a de cada perfil com `ghdir`. Listar, conectar uma nova pelo navegador e sair, sempre na pasta do
// perfil escolhido. Nunca troca a conta ativa (`gh auth switch`) nem pede token: a conta de cada projeto é a da pasta do
// perfil do workspace dele.
import type { EstadoDasContasDoGithub } from '../../compartilhado/canais-github';
import { perfilNaoEncontrado } from '../../compartilhado/textos';
import type { ServicoDePerfis } from '../identidade/perfis';
import { registrar } from '../log/log';
import { lerContasDoGh } from './contas-do-gh';
import type { ExecutorDoGh, ProgramaDoGh } from './executor-do-gh';
import { ENDERECO_DO_LOGIN, type AoLogin, type LoginEmAndamento } from './login-do-gh';

export interface DependenciasDasContasDoGithub {
  executar: ExecutorDoGh;
  localizarGh(): Promise<ProgramaDoGh | null>;
  perfis: Pick<ServicoDePerfis, 'lista' | 'pastaDaConta'>;
  iniciarLogin(gh: ProgramaDoGh, pasta: string | null, avisos: AoLogin): LoginEmAndamento;
  abrirNoNavegador(endereco: string): void;
}

export interface ServicoDeContasDoGithub {
  estado(): Promise<EstadoDasContasDoGithub>;
  /** `perfil` nulo: a pasta padrão do `gh`. */
  sair(perfil: string | null, login: string): Promise<void>;
  conectar(perfil: string | null): Promise<void>;
  cancelar(): void;
}

const MENSAGEM_DO_GH = (erro: string): string => erro.split('\n').find((l) => l.trim() !== '')?.trim().slice(0, 200) ?? 'O gh não respondeu.';
const SEM_GH = 'O GitHub CLI (gh) não está instalado.';
/** O teto de grupos do contrato: a pasta padrão e até 63 perfis com pasta própria. */
const MAXIMO_DE_GRUPOS = 64;

export function criarServicoDeContasDoGithub(deps: DependenciasDasContasDoGithub): ServicoDeContasDoGithub {
  let conectando: EstadoDasContasDoGithub['conectando'] = null;
  let login: LoginEmAndamento | null = null;
  let erro: string | null = null;

  /** Os grupos: a pasta padrão e cada perfil com `ghdir` válido agora (pasta repetida fica no primeiro perfil). */
  function grupos(): Array<{ perfil: string | null; pasta: string | null }> {
    const lista: Array<{ perfil: string | null; pasta: string | null }> = [{ perfil: null, pasta: null }];
    for (const perfil of deps.perfis.lista()) {
      if (perfil.ghdir === null || deps.perfis.pastaDaConta(perfil.nome) !== perfil.ghdir) continue;
      if (lista.some((g) => g.pasta === perfil.ghdir)) continue;
      lista.push({ perfil: perfil.nome, pasta: perfil.ghdir });
    }
    return lista.slice(0, MAXIMO_DE_GRUPOS);
  }

  /** A pasta do `gh` do perfil; perfil que sumiu ou ficou inválido é recusado (nada roda na pasta vazia). */
  function pastaDe(perfil: string | null): { ok: true; pasta: string | null } | { ok: false } {
    if (perfil === null) return { ok: true, pasta: null };
    const achado = deps.perfis.lista().find((p) => p.nome === perfil);
    if (!achado || deps.perfis.pastaDaConta(perfil) !== achado.ghdir) {
      erro = perfilNaoEncontrado(perfil);
      return { ok: false };
    }
    return { ok: true, pasta: achado.ghdir };
  }

  return {
    async estado() {
      const gh = await deps.localizarGh();
      if (gh === null) return { gh: 'sem-gh', perfis: [], conectando, erro };
      const perfis: EstadoDasContasDoGithub['perfis'] = [];
      for (const grupo of grupos()) {
        const contas = lerContasDoGh(await deps.executar(gh, { operacao: 'contas-do-gh' }, { pasta: grupo.pasta, fila: 'interativa' }));
        perfis.push({ perfil: grupo.perfil, contas: contas.slice(0, 20) });
      }
      return { gh: 'ok', perfis, conectando, erro };
    },
    async sair(perfil, alvo) {
      const gh = await deps.localizarGh();
      if (gh === null) {
        erro = SEM_GH;
        return;
      }
      const destino = pastaDe(perfil);
      if (!destino.ok) return;
      const resposta = await deps.executar(gh, { operacao: 'sair-da-conta-do-gh', login: alvo }, { pasta: destino.pasta, fila: 'interativa' });
      registrar({ nivel: 'info', origem: 'github', codigo: 'github.sair-da-conta-do-gh', dados: { estado: resposta.tipo === 'saiu' ? resposta.codigo : resposta.tipo } });
      if (resposta.tipo === 'saiu' && resposta.codigo === 0) erro = null;
      else erro = resposta.tipo === 'saiu' ? MENSAGEM_DO_GH(resposta.erro) : 'O gh não respondeu.';
    },
    async conectar(perfil) {
      if (login !== null) return;
      const gh = await deps.localizarGh();
      if (gh === null) {
        erro = SEM_GH;
        return;
      }
      const destino = pastaDe(perfil);
      if (!destino.ok) return;
      erro = null;
      conectando = { perfil, codigo: '', endereco: ENDERECO_DO_LOGIN };
      login = deps.iniciarLogin(gh, destino.pasta, {
        aoCodigo(codigo) {
          conectando = { perfil, codigo, endereco: ENDERECO_DO_LOGIN };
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
  };
}
