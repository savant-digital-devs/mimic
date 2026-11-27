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
  /** Caracteres de saída recebidos e ainda não confirmados com `consumido` (a interface de verdade confirma ao ler). */
  recebidos: number;
  confirmados: number;
  confirmarSempre: boolean;
}

let supervisor: Supervisor | undefined;
let pastaProjeto = '';
const abertos = new Map<string, Aberto>();
const emExecucao = new Map<string, { valor: boolean; em: number }[]>();
const estados = new Map<string, { estado: EstadoTerminal; codigoSaida?: number }>();

function atual(): Supervisor {
  if (!supervisor) throw new Error('chame iniciar() antes');
  return supervisor;
}

function dormir(ms: number): Promise<void> {
  return new Promise((resolver) => setTimeout(resolver, ms));
}

export function iniciar(opcoes: { pastaProjeto: string; mecanismos?: Partial<Mecanismos>; prazoDeInicioMs?: number; caminhoTerminais?: string }): void {
  pastaProjeto = opcoes.pastaProjeto;
  supervisor = new Supervisor({
    pastaDados: app.getPath('userData'),
    pastaDoProjeto: () => pastaProjeto,
    pastasDeProjeto: () => [pastaProjeto],
    caminhoTerminais: opcoes.caminhoTerminais ?? process.env.MIMIC_TERMINAIS_CJS,
    caminhoVigia: process.env.MIMIC_VIGIA_CJS,
    mecanismos: opcoes.mecanismos,
    ...(opcoes.prazoDeInicioMs !== undefined ? { prazoDeInicioMs: opcoes.prazoDeInicioMs } : {}),
  });
  supervisor.aoMudar((terminal) => estados.set(terminal.id, { estado: terminal.estado, ...(terminal.codigoSaida !== undefined ? { codigoSaida: terminal.codigoSaida } : {}) }));
  supervisor.instalarEncerramento(app);
  // Quem observa o terminal vivo é o supervisor; o cenário só guarda os avisos de "em execução" (desde o primeiro).
  supervisor.aoEmExecucao((terminalId, valor) => {
    const lista = emExecucao.get(terminalId) ?? [];
    lista.push({ valor, em: Date.now() });
    emExecucao.set(terminalId, lista);
  });
}

/** Sessão do Claude Code lida para a aba (D-308), ou null. */
export function sessaoDoClaude(id: string): string | null {
  return atual().sessaoDoClaude(id);
}

/** Cria um terminal pelo supervisor, sem pedir observação (como o restaurador faz), e devolve o id. */
export async function criarSemObservar(): Promise<string> {
  return (await criar({ args: ['-NoProfile', '-NoLogo'], conceder: false })).id;
}

/** Cria um terminal. Com `conceder` (padrão), abre a porta da interface e anexa, para o teste ler a saída. */
export async function criar(opcoes: { args?: string[]; conceder?: boolean; leitorLento?: boolean } = {}): Promise<{ id: string; pid: number | null; shell: string }> {
  const terminal = await atual().criar('projeto-de-teste', opcoes.args ? { args: opcoes.args } : {});
  const aberto: Aberto = { porta: undefined, saida: '', respostas: [], recebidos: 0, confirmados: 0, confirmarSempre: !opcoes.leitorLento };
  abertos.set(terminal.id, aberto);
  if (opcoes.conceder ?? true) {
    const id_ = terminal.id;
    const porta = await atual().conceder(terminal.id);
    aberto.porta = porta;
    porta.on('message', (evento) => {
      const mensagem = evento.data as Record<string, unknown>;
      if (mensagem.tipo === 'dados' && typeof mensagem.dados === 'string') {
        aberto.saida += mensagem.dados;
        aberto.recebidos += mensagem.dados.length;
        if (aberto.confirmarSempre) confirmar(id_, aberto);
      } else aberto.respostas.push(mensagem);
    });
    porta.start();
    porta.postMessage({ tipo: 'anexar', terminalId: terminal.id });
  }
  return { id: terminal.id, pid: pids().shells[terminal.id] ?? null, shell: terminal.metadados.shell ?? '' };
}

/** Confirma à porta tudo o que foi recebido e ainda não confirmado (o que a interface faz quando o xterm lê). */
function confirmar(id: string, aberto: Aberto): void {
  const falta = aberto.recebidos - aberto.confirmados;
  if (falta <= 0 || !aberto.porta) return;
  aberto.confirmados += falta;
  aberto.porta.postMessage({ tipo: 'consumido', terminalId: id, bytes: falta });
}

/** Quanto de saída já chegou à "interface" do teste. */
export function caracteresRecebidos(id: string): number {
  return abertos.get(id)?.recebidos ?? 0;
}

/** O leitor lento passa a confirmar tudo, inclusive o que ficou pendente. */
export function passarAConfirmar(id: string): void {
  const aberto = abertos.get(id);
  if (!aberto) return;
  aberto.confirmarSempre = true;
  confirmar(id, aberto);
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

/**
 * Envia uma mensagem qualquer pela porta da interface do terminal `idDaPorta` e devolve as respostas que não são dado
 * de terminal. Sem espera fixa: logo depois da mensagem vai uma sentinela (escrever com dados que não são texto),
 * cuja recusa tem um motivo (invalid_type) que nenhuma outra recusa dos testes tem; como a porta é ordenada, quando a recusa da sentinela chega, tudo que a mensagem
 * provocou já chegou.
 */
export async function enviarPelaInterface(idDaPorta: string, mensagem: unknown, prazoMs = 20_000): Promise<Record<string, unknown>[]> {
  const aberto = abertos.get(idDaPorta);
  if (!aberto?.porta) throw new Error('terminal sem porta de interface');
  const antes = aberto.respostas.length;
  aberto.porta.postMessage(mensagem);
  aberto.porta.postMessage({ tipo: 'escrever', terminalId: 'sentinela', dados: 1 });
  const limite = Date.now() + prazoMs;
  const daSentinela = (r: Record<string, unknown>) => typeof r.motivo === 'string' && r.motivo.includes('invalid_type');
  while (Date.now() < limite) {
    const novas = aberto.respostas.slice(antes);
    const indice = novas.findIndex(daSentinela);
    if (indice >= 0) return novas.slice(0, indice);
    await dormir(10);
  }
  throw new Error('a sentinela não foi respondida a tempo');
}

/** Corrida: pede encerrar assim que o registro do terminal aparece, antes de o processo de terminais ficar pronto. */
export async function corridaCriarEncerrar(): Promise<{ criacao: string; estado: string; shells: number[] }> {
  const supervisor = atual();
  const criacao = supervisor.criar('projeto-de-teste', { args: ['-NoProfile', '-NoLogo'] }).then(
    () => 'criou',
    (erro: Error) => erro.message,
  );
  let id: string | undefined;
  while ((id = supervisor.listar('projeto-de-teste')[0]?.id) === undefined) await dormir(1);
  await supervisor.encerrar(id);
  const resultado = await criacao;
  // Tempo para um shell que tenha nascido por engano aparecer.
  await dormir(3000);
  return { criacao: resultado, estado: supervisor.listar('projeto-de-teste')[0]?.estado ?? 'sem registro', shells: supervisor.pidsDosShells().map((s) => s.pid) };
}

/** Criação que estoura o prazo de início (use iniciar com prazoDeInicioMs pequeno). Devolve o que o supervisor mostra. */
export async function criarEstourandoPrazo(): Promise<{ mensagem: string; estado: string; pidTardio: number | null }> {
  const supervisor = atual();
  const mensagem = await supervisor.criar('projeto-de-teste', { args: ['-NoProfile', '-NoLogo'] }).then(
    () => 'criou',
    (erro: Error) => erro.message,
  );
  const estado = supervisor.listar('projeto-de-teste')[0]?.estado ?? 'sem registro';
  // O shell nasce depois do prazo: espera o início tardio ser reportado.
  const limite = Date.now() + 20_000;
  while (supervisor.pidsDosShells().length === 0 && Date.now() < limite) await dormir(25);
  return { mensagem, estado, pidTardio: supervisor.pidsDosShells()[0]?.pid ?? null };
}

/** Criação com o processo de terminais impossível de subir (caminho inexistente). */
export async function criarSemUtilidade(): Promise<{ mensagem: string; estado: string }> {
  const supervisor = atual();
  const mensagem = await supervisor.criar('projeto-de-teste', { args: ['-NoProfile', '-NoLogo'] }).then(
    () => 'criou',
    (erro: Error) => erro.message,
  );
  return { mensagem, estado: supervisor.listar('projeto-de-teste')[0]?.estado ?? 'sem registro' };
}

/** Derruba o vigia do supervisor (processo filho deste próprio principal). Devolve o PID que caiu. */
export function matarVigia(): number {
  const pid = atual().pidVigia;
  if (pid === undefined) throw new Error('não há vigia');
  process.kill(pid);
  return pid;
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


/** Passa a observar o terminal: o vigia avisa quando o console do shell ganha ou perde outro processo. */
export function observar(id: string): void {
  atual().observar(id);
}

/** Valores de "em execução" avisados para o terminal, na ordem, com o instante (ms) em que chegaram. */
export function historicoEmExecucao(id: string): { valor: boolean; em: number }[] {
  return emExecucao.get(id) ?? [];
}

/** Espera o próximo aviso com `valor` depois de `apos` (instante, ms). Devolve o instante em que chegou, ou null no prazo. */
export async function esperarEmExecucao(id: string, valor: boolean, apos: number, prazoMs: number): Promise<number | null> {
  const limite = Date.now() + prazoMs;
  while (Date.now() < limite) {
    const achado = (emExecucao.get(id) ?? []).find((aviso) => aviso.valor === valor && aviso.em >= apos);
    if (achado) return achado.em;
    await dormir(10);
  }
  return null;
}

/** Cria `quantos` terminais (sem porta de interface) e devolve os ids. */
export async function criarVarios(quantos: number): Promise<string[]> {
  const ids: string[] = [];
  for (let i = 0; i < quantos; i++) ids.push((await criar({ args: ['-NoProfile', '-NoLogo'], conceder: false })).id);
  return ids;
}

/**
 * Prova de estabilidade pelo caminho real: `ciclos` vezes, cria `porCiclo` terminais observados, põe um programa rodando
 * em metade deles e encerra todos (o pseudoterminal fecha o console enquanto o vigia o consulta a cada segundo).
 * Devolve os PIDs do vigia vistos a cada ciclo (precisa ser um só) e quantos avisos de "em execução" chegaram.
 */
export async function ciclosDeEncerrar(ciclos: number, porCiclo: number, programa: string): Promise<{ vigias: number[]; avisos: number; semPrimeiroAviso: number }> {
  const vigias = new Set<number>();
  const todos: string[] = [];
  let semPrimeiroAviso = 0;
  for (let ciclo = 0; ciclo < ciclos; ciclo++) {
    const ids = await criarVarios(porCiclo);
    todos.push(...ids);
    for (const id of ids) observar(id);
    // O primeiro aviso de cada terminal prova que o vigia já está consultando aquele console (anexando a cada segundo):
    // só a partir daí o encerramento exercita o risco. Sem isso, o desobservar cancelaria o pedido ainda na conferência.
    for (const id of ids) {
      const limite = Date.now() + 15_000;
      while (historicoEmExecucao(id).length === 0 && Date.now() < limite) await dormir(10);
      if (historicoEmExecucao(id).length === 0) semPrimeiroAviso++;
    }
    ids.forEach((id, i) => {
      if (i % 2 === 0) escrever(id, `${programa}\r`);
    });
    // Espera variada: o encerramento cai em pontos diferentes do ciclo de 1 s de consulta.
    await dormir(300 + ((ciclo * 137) % 900));
    await Promise.all(ids.map((id) => encerrar(id)));
    const vigia = atual().pidVigia;
    if (vigia !== undefined) vigias.add(vigia);
  }
  // Só os avisos dos terminais destes ciclos (cada um tem pelo menos o primeiro).
  return { vigias: [...vigias], avisos: todos.reduce((soma, id) => soma + historicoEmExecucao(id).length, 0), semPrimeiroAviso };
}

export function instante(): number {
  return Date.now();
}
