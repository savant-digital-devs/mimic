// Cenário dos testes de terminais.json (plano 20, tarefa 3): roda DENTRO do processo principal do Electron (aberto por
// comElectron) com um Supervisor de verdade, o Armazem de verdade e o TerminaisGuardados ligados como em index.ts.
// Tudo o que entra e sai é JSON. A pasta pessoal (USERPROFILE) é sempre a temporária do teste.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { app } from 'electron';
import { Armazem } from '../../src/principal/dados/armazem';
import { EsquemaTerminaisGuardados, TerminaisGuardadosPadrao } from '../../src/principal/dados/esquemas';
import { MIGRACOES_TERMINAIS, VERSAO_TERMINAIS } from '../../src/principal/dados/migracoes';
import { TerminaisGuardados } from '../../src/principal/terminais/guardados';
import { Supervisor } from '../../src/principal/terminais/supervisor';

const PROJETO = 'projeto-de-teste';

let supervisor: Supervisor | undefined;
let guardados: TerminaisGuardados | undefined;
let arquivo = '';
let ordem: string[] = [];

const atual = (): Supervisor => {
  if (!supervisor) throw new Error('chame iniciar() antes');
  return supervisor;
};

const dormir = (ms: number): Promise<void> => new Promise((resolver) => setTimeout(resolver, ms));

/** O ambiente do processo com `pastas` à frente do PATH (uma chave só, qualquer que seja a grafia de "Path"). */
function comPathNaFrente(pastas: string[]): NodeJS.ProcessEnv {
  const chave = Object.keys(process.env).find((nome) => nome.toUpperCase() === 'PATH') ?? 'Path';
  const resto = Object.fromEntries(Object.entries(process.env).filter(([nome]) => nome.toUpperCase() !== 'PATH'));
  return { ...resto, [chave]: [...pastas, process.env[chave] ?? ''].join(';') };
}

export async function iniciar(opcoes: { pastaProjeto: string; pastaDosDados: string; pathNaFrente?: string[] }): Promise<void> {
  arquivo = join(opcoes.pastaDosDados, 'terminais.json');
  const armazem = new Armazem(arquivo, EsquemaTerminaisGuardados, TerminaisGuardadosPadrao, VERSAO_TERMINAIS, MIGRACOES_TERMINAIS);
  const lido = await armazem.ler();
  supervisor = new Supervisor({
    pastaDados: app.getPath('userData'),
    pastaDoProjeto: () => opcoes.pastaProjeto,
    pastasDeProjeto: () => [opcoes.pastaProjeto],
    caminhoTerminais: process.env.MIMIC_TERMINAIS_CJS,
    caminhoVigia: process.env.MIMIC_VIGIA_CJS,
    ...(opcoes.pathNaFrente ? { ambienteBase: comPathNaFrente(opcoes.pathNaFrente) } : {}),
  });
  const sv = supervisor;
  guardados = new TerminaisGuardados({
    armazem,
    abas: (projetoId) => sv.abas(projetoId).map((t) => ({ numero: t.numero, estado: t.estado, sessaoClaude: t.sessaoClaude, emExecucao: t.emExecucao })),
    projetos: () => [PROJETO],
    liberado: (projetoId) => projetoId === PROJETO,
    congelarSessoes: () => {
      ordem.push('sessoes-congeladas');
      sv.congelarSessoes();
    },
    descongelarSessoes: () => sv.descongelarSessoes(),
    inicial: lido.valor,
  });
  const g = guardados;
  sv.antesDeEncerrar(() => {
    ordem.push('antes-de-encerrar');
    g.congelar('sair');
  });
  sv.aoMudar((terminal) => {
    // O primeiro `encerrando` de qualquer terminal marca o início do encerramento.
    if (terminal.estado === 'encerrando') ordem.push(`encerrando:${terminal.numero}`);
    g.atualizar(terminal.projetoId);
  });
  sv.instalarEncerramento(app);
}

/** Cria uma aba pelo supervisor e espera o shell subir. Devolve o número e o id. */
export async function criarAba(): Promise<{ id: string; numero: number }> {
  const terminal = await atual().criar(PROJETO, { args: ['-NoProfile', '-NoLogo'] });
  return { id: terminal.id, numero: terminal.numero };
}

/** Registra a aba na hora, sem esperar o shell subir (o evento de aba criada). */
export function abrirAba(): { id: string; numero: number } {
  const { terminal } = atual().abrir(PROJETO, { args: ['-NoProfile', '-NoLogo'] });
  return { id: terminal.id, numero: terminal.numero };
}

/**
 * Recria abas guardadas como na partida (Supervisor.restaurar): com `claude`, as que têm sessão já nascem retomando; sem, ficam
 * com a faixa e o botão. Devolve o id de cada aba e espera os shells subirem.
 */
export async function restaurar(abas: { numero: number; sessaoClaude: string | null; rodando: boolean }[], claude: string | null): Promise<string[]> {
  const recriados = atual().restaurar(PROJETO, abas, { retomar: claude !== null, claude });
  guardados?.marcarRestaurado(PROJETO);
  await Promise.allSettled(recriados.map((r) => r.iniciado));
  return recriados.map((r) => r.terminal.id);
}

/** "Retomar sessão do Claude" (o botão): devolve o id da aba nova, ou null se não retomou. */
export async function retomar(id: string): Promise<string | null> {
  const novo = await atual().retomar(id);
  if (!novo) return null;
  await novo.iniciado.catch(() => undefined);
  return novo.terminal.id;
}

export function ativar(numero: number): void {
  guardados?.ativar(PROJETO, numero);
}

export function escrever(id: string, dados: string): void {
  atual().escrever(id, dados);
}

export function sessaoDoClaude(id: string): string | null {
  return atual().sessaoDoClaude(id);
}

/** O que está no arquivo agora (ou null se ainda não existe). */
export function noArquivo(): unknown {
  try {
    return JSON.parse(readFileSync(arquivo, 'utf8'));
  } catch {
    return null;
  }
}

/** Espera o arquivo satisfazer o teste (que roda aqui, por nome) e devolve em quantos ms isso aconteceu, ou null no prazo. */
export async function esperarNoArquivo(condicao: 'aba-criada' | 'sessao' | 'rodando' | 'sem-sessao', prazoMs: number): Promise<number | null> {
  const inicio = Date.now();
  while (Date.now() - inicio < prazoMs) {
    const abas = ((noArquivo() as { projetos?: Record<string, { abas: { sessaoClaude: string | null; rodando: boolean }[] }> } | null)?.projetos?.[PROJETO]?.abas ?? []) as { sessaoClaude: string | null; rodando: boolean }[];
    if (condicao === 'aba-criada' && abas.length > 0) return Date.now() - inicio;
    if (condicao === 'sessao' && abas.some((a) => a.sessaoClaude !== null)) return Date.now() - inicio;
    if (condicao === 'rodando' && abas.some((a) => a.rodando)) return Date.now() - inicio;
    if (condicao === 'sem-sessao' && abas.length > 0 && abas.every((a) => a.sessaoClaude === null)) return Date.now() - inicio;
    await dormir(50);
  }
  return null;
}

export function instante(): number {
  return Date.now();
}

/** Derruba o processo de terminais (queda fora do encerramento) e espera todas as abas ficarem em `falha`/`encerrado`. */
export async function derrubarProcessoDeTerminais(prazoMs: number): Promise<boolean> {
  const pid = atual().pidTerminais;
  if (pid === undefined) throw new Error('sem processo de terminais');
  process.kill(pid);
  const limite = Date.now() + prazoMs;
  while (Date.now() < limite) {
    if (atual().abas(PROJETO).every((t) => t.estado === 'falha' || t.estado === 'encerrado')) return true;
    await dormir(50);
  }
  return false;
}

/** Fecha como o `before-quit`: `encerrarTudo` do supervisor (o gancho congela antes). Devolve a ordem observada. */
export async function encerrar(): Promise<string[]> {
  ordem = [];
  await atual().encerrarTudo();
  return ordem;
}

export function congelado(): boolean {
  return guardados?.congelado() ?? false;
}

export function estadosDasAbas(): string[] {
  return atual().abas(PROJETO).map((t) => t.estado);
}
