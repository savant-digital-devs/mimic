// Cenário dos testes de terminais: roda DENTRO do processo principal do Electron (aberto por comElectron) e expõe,
// como funções exportadas, o que os testes precisam do Supervisor. Tudo o que entra e sai é JSON.
// A "interface" aqui é este próprio módulo: ele recebe a ponta cliente da porta concedida e faz o papel do renderizador.
import { app, type MessagePortMain } from 'electron';
import type { Mecanismos } from '../../src/principal/terminais/supervisor';
import { Supervisor } from '../../src/principal/terminais/supervisor';
import type { EstadoTerminal } from '../../src/terminais/maquina-estados';

interface Aberto {
  porta: MessagePortMain | undefined;
  saida: string;
  respostas: Record<string, unknown>[];
}

let supervisor: Supervisor | undefined;
let pastaProjeto = '';
const abertos = new Map<string, Aberto>();
const estados = new Map<string, { estado: EstadoTerminal; codigoSaida?: number }>();

function atual(): Supervisor {
  if (!supervisor) throw new Error('chame iniciar() antes');
  return supervisor;
}

function dormir(ms: number): Promise<void> {
  return new Promise((resolver) => setTimeout(resolver, ms));
}

export function iniciar(opcoes: { pastaProjeto: string; mecanismos?: Partial<Mecanismos> }): void {
  pastaProjeto = opcoes.pastaProjeto;
  supervisor = new Supervisor({
    pastaDados: app.getPath('userData'),
    pastaDoProjeto: () => pastaProjeto,
    pastasDeProjeto: () => [pastaProjeto],
    caminhoTerminais: process.env.MIMIC_TERMINAIS_CJS,
    caminhoVigia: process.env.MIMIC_VIGIA_CJS,
    mecanismos: opcoes.mecanismos,
  });
  supervisor.aoMudar((terminal) => estados.set(terminal.id, { estado: terminal.estado, ...(terminal.codigoSaida !== undefined ? { codigoSaida: terminal.codigoSaida } : {}) }));
  supervisor.instalarEncerramento(app);
}

/** Cria um terminal. Com `conceder` (padrão), abre a porta da interface e anexa, para o teste ler a saída. */
export async function criar(opcoes: { args?: string[]; conceder?: boolean } = {}): Promise<{ id: string; pid: number | null; shell: string }> {
  const terminal = await atual().criar('projeto-de-teste', opcoes.args ? { args: opcoes.args } : {});
  const aberto: Aberto = { porta: undefined, saida: '', respostas: [] };
  abertos.set(terminal.id, aberto);
  if (opcoes.conceder ?? true) {
    const porta = await atual().conceder(terminal.id);
    aberto.porta = porta;
    porta.on('message', (evento) => {
      const mensagem = evento.data as Record<string, unknown>;
      if (mensagem.tipo === 'dados' && typeof mensagem.dados === 'string') aberto.saida += mensagem.dados;
      else aberto.respostas.push(mensagem);
    });
    porta.start();
    porta.postMessage({ tipo: 'anexar', terminalId: terminal.id });
  }
  return { id: terminal.id, pid: pids().shells[terminal.id] ?? null, shell: terminal.metadados.shell ?? '' };
}

export function escrever(id: string, dados: string): void {
  atual().escrever(id, dados);
}

export function saida(id: string): string {
  return abertos.get(id)?.saida ?? '';
}

export async function esperarTexto(id: string, texto: string, prazoMs: number): Promise<boolean> {
  const limite = Date.now() + prazoMs;
  while (Date.now() < limite) {
    if (saida(id).includes(texto)) return true;
    await dormir(25);
  }
  return saida(id).includes(texto);
}

export function terminal(id: string): { estado: EstadoTerminal; codigoSaida?: number } | null {
  return estados.get(id) ?? null;
}

export async function esperarEstado(id: string, estado: EstadoTerminal, prazoMs: number): Promise<boolean> {
  const limite = Date.now() + prazoMs;
  while (Date.now() < limite) {
    if (estados.get(id)?.estado === estado) return true;
    await dormir(25);
  }
  return estados.get(id)?.estado === estado;
}

export async function encerrar(id: string): Promise<void> {
  await atual().encerrar(id);
}

/** Envia uma mensagem qualquer pela porta da interface do terminal `idDaPorta` e devolve o que não for dado de terminal. */
export async function enviarPelaInterface(idDaPorta: string, mensagem: unknown, esperaMs = 500): Promise<Record<string, unknown>[]> {
  const aberto = abertos.get(idDaPorta);
  if (!aberto?.porta) throw new Error('terminal sem porta de interface');
  const antes = aberto.respostas.length;
  aberto.porta.postMessage(mensagem);
  await dormir(esperaMs);
  return aberto.respostas.slice(antes);
}

export function pids(): { principal: number; terminais: number | null; vigia: number | null; shells: Record<string, number> } {
  const registros: Record<string, number> = {};
  for (const { id, pid } of listarComPid()) registros[id] = pid;
  return { principal: process.pid, terminais: atual().pidTerminais ?? null, vigia: atual().pidVigia ?? null, shells: registros };
}

/** PID do shell de cada terminal vivo, lido do mapa que o supervisor mantém. */
function listarComPid(): { id: string; pid: number }[] {
  return atual().pidsDosShells();
}

/** Fecha o Mimic como o usuário faria: pelo caminho normal de saída do aplicativo (before-quit). */
export function fecharApp(): void {
  setImmediate(() => app.quit());
}

export async function limpar(): Promise<void> {
  if (supervisor) await supervisor.encerrarTudo();
}
