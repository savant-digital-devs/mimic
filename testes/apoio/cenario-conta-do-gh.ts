// Cenário da conta do `gh` nos terminais (F-17, R-17.12): roda DENTRO do processo principal do Electron (aberto por comElectron),
// com o Supervisor de verdade, o leitor de perfis de verdade (o `perfis.conf` e as pastas do `gh` de uma pasta pessoal temporária)
// e a mesma ligação do `index.ts` entre o workspace do projeto e a conta (`contaDoProjeto`). O ambiente do Mimic que os terminais
// herdam traz `GH_TOKEN` e um `GH_CONFIG_DIR` de fora, e a pasta dos programas de teste à frente do PATH (o `gh.cmd` do substituto).
import { app, type MessagePortMain } from 'electron';
import type { VisaoDosProjetos } from '../../src/compartilhado/projetos/visao';
import { contaDoProjeto } from '../../src/principal/identidade/conta-do-perfil';
import { criarPastaDoMimic, inspecionarPastaDoGh, lerArquivoDePerfis } from '../../src/principal/identidade/disco-de-perfis';
import { ServicoDePerfis } from '../../src/principal/identidade/perfis';
import { Supervisor } from '../../src/principal/terminais/supervisor';

export interface OpcoesDoCenario {
  /** O ambiente da pasta pessoal temporária (USERPROFILE, APPDATA, MIMIC_TESTE_PERFIS…). */
  envPessoal: Record<string, string>;
  pastaPessoal: string;
  pastaDeDados: string;
  /** A pasta com o `gh.cmd` do substituto, que vai à frente do PATH dos terminais. */
  programas: string;
  /** Projeto → pasta e workspace. */
  projetos: Record<string, { pasta: string; workspaceId: string }>;
  /** Workspace → perfil. */
  workspaces: Record<string, string | null>;
  /** O que o ambiente do Mimic traz e os terminais não podem herdar. */
  herdado: Record<string, string>;
}

let supervisor: Supervisor | undefined;
let perfis: ServicoDePerfis | undefined;
let opcoes: OpcoesDoCenario | undefined;
const saidas = new Map<string, string>();
const portas = new Map<string, MessagePortMain>();
/** Projetos cuja conta do `gh`, ao ser resolvida, lança. */
const contaQueLanca = new Set<string>();

function atual(): { supervisor: Supervisor; perfis: ServicoDePerfis; opcoes: OpcoesDoCenario } {
  if (!supervisor || !perfis || !opcoes) throw new Error('chame iniciar() antes');
  return { supervisor, perfis, opcoes };
}

function visao(): Pick<VisaoDosProjetos, 'projetos' | 'workspaces'> {
  const { opcoes: o } = atual();
  return {
    projetos: Object.entries(o.projetos).map(([id, p]) => ({ id, workspaceId: p.workspaceId }) as VisaoDosProjetos['projetos'][number]),
    workspaces: Object.entries(o.workspaces).map(([id, perfil]) => ({ id, perfil }) as VisaoDosProjetos['workspaces'][number]),
  };
}

const dormir = (ms: number): Promise<void> => new Promise((resolver) => setTimeout(resolver, ms));

export function iniciar(dados: OpcoesDoCenario): void {
  opcoes = dados;
  const pastas = (): string[] => Object.values(dados.projetos).map((p) => p.pasta);
  perfis = new ServicoDePerfis({
    caminho: dados.envPessoal.MIMIC_TESTE_PERFIS ?? '',
    lerArquivo: lerArquivoDePerfis,
    observar: () => () => undefined,
    inspecionarPasta: inspecionarPastaDoGh,
    criarPasta: criarPastaDoMimic,
    registrar: () => undefined,
    pastaDeDados: dados.pastaDeDados,
    outrasPastasDoMimic: [app.getPath('userData')],
    pastaDoUsuario: dados.pastaPessoal,
    pastasDeProjeto: pastas,
  });
  const ambienteBase: NodeJS.ProcessEnv = {};
  for (const [nome, valor] of Object.entries(process.env)) if (nome.toUpperCase() !== 'PATH') ambienteBase[nome] = valor;
  Object.assign(ambienteBase, dados.envPessoal, dados.herdado, { Path: `${dados.programas};${process.env.PATH ?? process.env.Path ?? ''}` });
  const servicoDePerfis = perfis;
  supervisor = new Supervisor({
    pastaDados: app.getPath('userData'),
    pastaDoProjeto: (projetoId) => {
      const projeto = dados.projetos[projetoId];
      if (!projeto) throw new Error('projeto desconhecido');
      return projeto.pasta;
    },
    pastasDeProjeto: pastas,
    caminhoTerminais: process.env.MIMIC_TERMINAIS_CJS,
    caminhoVigia: process.env.MIMIC_VIGIA_CJS,
    ambienteBase,
    ambienteDoProjeto: (projetoId) => {
      // Como o `index.ts` quando o leitor de perfis ainda não existe: resolver a conta lança.
      if (contaQueLanca.has(projetoId)) throw new Error('os perfis ainda não foram lidos');
      return contaDoProjeto(servicoDePerfis, visao(), projetoId);
    },
  });
  supervisor.instalarEncerramento(app);
}

/** Daqui em diante, resolver a conta do `gh` deste projeto lança (R-17.12: o terminal tem de falhar fechado). */
export function contaLanca(projetoId: string, lanca: boolean): void {
  if (lanca) contaQueLanca.add(projetoId);
  else contaQueLanca.delete(projetoId);
}

/**
 * Abre um terminal no projeto e espera o início terminar (bem ou mal), mais `folgaMs` para um shell tardio aparecer. Devolve o
 * estado, o código do motivo da falha e se algum shell nasceu para ele (PID conhecido), e a saída que chegou.
 */
export async function abrirEsperando(projetoId: string, folgaMs: number): Promise<{ estado: string | null; codigo: string | null; shell: boolean }> {
  const { supervisor: s } = atual();
  const aberto = s.abrir(projetoId, { args: ['-NoProfile', '-NoLogo'] });
  await aberto.iniciado.catch(() => undefined);
  await dormir(folgaMs);
  const terminal = s.obter(aberto.terminal.id);
  return {
    estado: terminal?.estado ?? null,
    codigo: terminal?.falha?.codigo ?? null,
    shell: s.pidsDosShells().some((p) => p.id === aberto.terminal.id),
  };
}

/** Os perfis válidos lidos do `perfis.conf` e a pasta da conta de cada um (o que o cenário montou). */
export function perfisLidos(): { nome: string; pasta: string | null }[] {
  const { perfis: p } = atual();
  return p.lista().map((perfil) => ({ nome: perfil.nome, pasta: p.pastaDaConta(perfil.nome) }));
}

/** "Configurações do workspace" trocando o perfil: os terminais abertos ficam como estão. */
export function definirPerfil(workspaceId: string, perfil: string | null): void {
  atual().opcoes.workspaces[workspaceId] = perfil;
}

async function anexar(id: string): Promise<void> {
  const porta = await atual().supervisor.conceder(id);
  saidas.set(id, '');
  porta.on('message', (evento) => {
    const mensagem = evento.data as Record<string, unknown>;
    if (mensagem.tipo === 'dados' && typeof mensagem.dados === 'string') {
      saidas.set(id, (saidas.get(id) ?? '') + mensagem.dados);
      porta.postMessage({ tipo: 'consumido', terminalId: id, bytes: mensagem.dados.length });
    }
  });
  porta.start();
  porta.postMessage({ tipo: 'anexar', terminalId: id });
  portas.set(id, porta);
}

/** Um terminal de shell no projeto, sem perfil do PowerShell, já anexado para o teste ler a saída. */
export async function criar(projetoId: string): Promise<string> {
  const terminal = await atual().supervisor.criar(projetoId, { args: ['-NoProfile', '-NoLogo'] });
  await anexar(terminal.id);
  return terminal.id;
}

export function escrever(id: string, texto: string): void {
  atual().supervisor.escrever(id, texto);
}

/** Esquece a saída lida até aqui: o próximo `esperar` só vê o que chegar depois. */
export function limparSaida(id: string): void {
  saidas.set(id, '');
}

/** A saída sem as sequências de controle do console e sem quebras de linha (a linha longa pode vir quebrada pelo console). */
function textoDe(id: string): string {
  return (
    (saidas.get(id) ?? '')
      // eslint-disable-next-line no-control-regex -- são justamente as sequências OSC do console que saem
      .replace(/\u001b\][^\u0007\u001b]*(?:\u0007|\u001b\\)/g, '')
      // eslint-disable-next-line no-control-regex -- e as sequências CSI
      .replace(/\u001b\[[0-9;?]*[ -/]*[@-~]/g, '')
      .replace(/[\r\n]/g, '')
  );
}

/** Espera `padrao` (expressão regular) na saída do terminal e devolve a primeira captura, ou `null` no prazo. */
export async function esperar(id: string, padrao: string, prazoMs: number): Promise<string | null> {
  const expressao = new RegExp(padrao);
  const limite = Date.now() + prazoMs;
  for (;;) {
    const achado = expressao.exec(textoDe(id));
    if (achado) return achado[1] ?? achado[0];
    if (Date.now() >= limite) return null;
    await dormir(50);
  }
}

export async function esperarEncerrado(id: string, prazoMs: number): Promise<boolean> {
  const limite = Date.now() + prazoMs;
  while (Date.now() < limite) {
    if (atual().supervisor.obter(id)?.estado === 'encerrado') return true;
    await dormir(50);
  }
  return false;
}

/** "Reiniciar" (R-05.11): o id do terminal novo, já anexado. */
export async function reiniciar(id: string): Promise<string> {
  const aberto = atual().supervisor.reiniciar(id);
  if (!aberto) throw new Error('o terminal não pode ser reiniciado');
  await aberto.iniciado;
  await anexar(aberto.terminal.id);
  return aberto.terminal.id;
}

export function terminaisComPerfilAnterior(projetoId: string, perfilAtual: string | null): string[] {
  return atual().supervisor.terminaisComPerfilAnterior(projetoId, perfilAtual);
}

export async function limpar(): Promise<void> {
  for (const porta of portas.values()) porta.close();
  portas.clear();
  if (supervisor) await supervisor.encerrarTudo();
}
