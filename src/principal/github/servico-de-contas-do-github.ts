// D-281, F-17: as contas do GitHub no Mimic. São as contas logadas no `gh` (o Mimic não guarda credencial), agrupadas pela
// pasta do `gh`: a padrão e a de cada perfil com `ghdir`. Listar, conectar uma nova pelo navegador e sair, sempre na pasta do
// perfil escolhido. Nunca troca a conta ativa (`gh auth switch`) nem pede token: a conta de cada projeto é a da pasta do
// perfil do workspace dele.
import type { EstadoDasContasDoGithub } from '../../compartilhado/canais-github';
import { perfilNaoEncontrado, TEXTOS_DO_GITHUB } from '../../compartilhado/textos';
import { pastasDoGh } from '../identidade/conta-do-perfil';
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
  /** `soPadrao`: só a pasta padrão do `gh` (a barra de status), sem rodar o `gh` em cada pasta de perfil. */
  estado(opcoes?: { soPadrao?: boolean }): Promise<EstadoDasContasDoGithub>;
  /** `perfil` nulo: a pasta padrão do `gh`. */
  sair(perfil: string | null, login: string): Promise<void>;
  conectar(perfil: string | null): Promise<void>;
  cancelar(): void;
}

const MENSAGEM_DO_GH = (erro: string): string => erro.split('\n').find((l) => l.trim() !== '')?.trim().slice(0, 200) ?? TEXTOS_DO_GITHUB.ghNaoRespondeu;
const SEM_GH = TEXTOS_DO_GITHUB.ghNaoInstalado;
/** O teto de grupos do contrato: a pasta padrão e até 63 perfis com pasta própria. */
const MAXIMO_DE_GRUPOS = 64;

export function criarServicoDeContasDoGithub(deps: DependenciasDasContasDoGithub): ServicoDeContasDoGithub {
  let conectando: EstadoDasContasDoGithub['conectando'] = null;
  let login: LoginEmAndamento | null = null;
  let erro: string | null = null;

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
    async estado(opcoes = {}) {
      const gh = await deps.localizarGh();
      if (gh === null) return { gh: 'sem-gh', perfis: [], conectando, erro };
      const perfis: EstadoDasContasDoGithub['perfis'] = [];
      const grupos = opcoes.soPadrao === true ? [{ perfil: null, pasta: null }] : pastasDoGh(deps.perfis).slice(0, MAXIMO_DE_GRUPOS);
      for (const grupo of grupos) {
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
      else erro = resposta.tipo === 'saiu' ? MENSAGEM_DO_GH(resposta.erro) : TEXTOS_DO_GITHUB.ghNaoRespondeu;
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
          if (resultado === 'falhou') erro = TEXTOS_DO_GITHUB.loginNaoTerminou;
        },
      });
    },
    cancelar() {
      login?.cancelar();
    },
  };
}
