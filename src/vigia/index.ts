// Vigia: processo auxiliar único, iniciado pelo principal (electron.exe com ELECTRON_RUN_AS_NODE), que existe para
// garantir que nenhuma árvore de shell sobre quando o principal ou o processo de terminais morre sem avisar.
// Recebe pelo stdin, uma linha JSON por mensagem: registrar {papel, pid, desde, ate, filhosAte?}, remover {pid}, varrer {pid},
// observar {pid}, desobservar {pid}. `observar(pidDoShell)` vale só para shell registrado com data de criação conferida;
// o vigia avisa {t:'em-execucao', pid, valor} no primeiro instante e a cada mudança (consulta de 1 s pela lista de
// processos do console, D-112). `desobservar` responde {t:'desobservado', pid} quando o vigia já não consulta aquele console;
// se o vigia desistir sozinho de um shell, ou recusar um `observar` que não passou na conferência (shell ainda sem registro
// com data conferida, ou varredura em curso), avisa {t:'observacao-parou', pid, motivo} (ver ControleDeObservacao).
// Quando muda o conjunto de PIDs do console de um shell observado, fotografa e avisa {t:'console', pid, processos:[{pid, criado}]}.
// `desde` é o instante (ms) antes do qual o processo não pode ter nascido. A data de criação é lida na primeira
// fotografia depois do registro, e nenhuma varredura acontece antes disso: nunca se mata por PID sem data conferida.
// Se o principal morrer (o stdin fecha ou o PID some), encerra as árvores dos shells e o processo de terminais.
// Se só o processo de terminais morrer, encerra as árvores dos shells registrados e segue vigiando.
// Nunca lê nem registra conteúdo de terminal nem variáveis de ambiente.
import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { carregarListaDoConsole, ControleDeObservacao, ObservadorDeDescendentes, type EventoDoVigia } from './descendentes';
import { identificar, lerFotografia, topoDasArvores, type Processo, type Raiz } from './varredura';

type Papel = 'principal' | 'terminais' | 'shell';
interface Alvo {
  papel: Papel;
  pid: number;
  criado: number | undefined;
  desde: number;
  /** Instante do registro (ms): a data de criação lida depois só vale se não for posterior a ele. */
  ate: number;
  /** Já houve uma fotografia depois do registro (com ou sem o processo nela). */
  consultado: boolean;
  /** Instante em que se sabe que o processo já estava morto (reenvio de queda): limite superior da criação dos filhos. */
  filhosAte?: number;
}

const SISTEMA = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32');
const POWERSHELL = join(SISTEMA, 'WindowsPowerShell', 'v1.0', 'powershell.exe');
const TASKKILL = join(SISTEMA, 'taskkill.exe');
const INTERVALO_DE_CONFERENCIA_MS = 200;
const PRAZO_DE_COMANDO_MS = 10_000;

const alvos = new Map<number, Alvo>();
let varrendo = false;
let consultaEmCurso: Promise<void> | undefined;

function avisar(evento: EventoDoVigia): void {
  process.stdout.write(`${JSON.stringify(evento)}\n`);
}

function executar(arquivo: string, args: string[]): Promise<string | undefined> {
  return new Promise((resolver) => {
    execFile(arquivo, args, { windowsHide: true, maxBuffer: 16 * 1024 * 1024, encoding: 'utf8', timeout: PRAZO_DE_COMANDO_MS }, (erro, saida) => resolver(erro ? undefined : saida));
  });
}

/** Tabela de processos agora: PID, PID pai e data de criação em ms. `undefined` se o PowerShell falhar. */
async function fotografar(): Promise<Processo[] | undefined> {
  const comando =
    "Get-CimInstance -ClassName Win32_Process | Where-Object { $_.CreationDate } | ForEach-Object { '{0} {1} {2}' -f $_.ProcessId, $_.ParentProcessId, ([DateTimeOffset]$_.CreationDate).ToUnixTimeMilliseconds() }";
  const saida = await executar(POWERSHELL, ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', comando]);
  return saida === undefined ? undefined : lerFotografia(saida);
}

/** Lê a data de criação de todo registrado ainda não consultado, numa fotografia tirada agora. */
async function consultarDatas(): Promise<void> {
  const pendentes = [...alvos.values()].filter((alvo) => !alvo.consultado);
  if (pendentes.length === 0) return;
  const foto = await fotografar();
  if (!foto) return;
  const porPid = new Map(foto.map((processo) => [processo.pid, processo]));
  for (const alvo of pendentes) {
    const achado = porPid.get(alvo.pid);
    // PID ocupado por processo anterior ao limite inferior é de outro dono: o nosso já morreu.
    alvo.criado = identificar(achado, alvo.desde, alvo.ate);
    alvo.consultado = true;
  }
}

/** Espera todas as consultas pendentes terminarem (uma por vez, repetindo para o que chegou no meio). */
async function esperarConsultas(): Promise<void> {
  for (let volta = 0; volta < 5 && [...alvos.values()].some((alvo) => !alvo.consultado); volta++) {
    consultaEmCurso ??= consultarDatas().finally(() => {
      consultaEmCurso = undefined;
    });
    await consultaEmCurso;
  }
}

/** Observação de "em execução": só shell registrado com data de criação conferida (nunca por PID solto). */
const observacao = new ControleDeObservacao({
  conferir: async (pid) => {
    await esperarConsultas();
    const alvo = alvos.get(pid);
    return !varrendo && alvo?.papel === 'shell' && alvo.criado !== undefined;
  },
  criarObservador: (opcoes) => new ObservadorDeDescendentes({ ...opcoes, listar: carregarListaDoConsole() }),
  avisar,
  criados: async (pids) => {
    const foto = await fotografar();
    if (!foto) return undefined;
    const porPid = new Map(foto.map((processo) => [processo.pid, processo]));
    return pids.flatMap((pid) => {
      const achado = porPid.get(pid);
      return achado ? [{ pid, criado: achado.criado }] : [];
    });
  },
});

function desobservar(pid: number): void {
  observacao.desobservar(pid, false);
}

function vivo(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (erro) {
    return (erro as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/** Encerra as árvores dos alvos dados: varredura por PID pai e data de criação, depois taskkill /T /F. */
async function encerrarArvores(raizes: Alvo[], motivo: string): Promise<void> {
  if (raizes.length === 0) return;
  for (const alvo of raizes) desobservar(alvo.pid);
  await esperarConsultas();
  for (const alvo of raizes) alvos.delete(alvo.pid);
  const foto = await fotografar();
  if (!foto) {
    avisar({ t: 'falha', motivo: 'fotografia indisponível', alvo: motivo });
    return;
  }
  const topo = topoDasArvores(
    foto,
    raizes.map((alvo): Raiz => ({ pid: alvo.pid, criado: alvo.criado, desde: alvo.desde, ...(alvo.filhosAte !== undefined ? { filhosAte: alvo.filhosAte } : {}) })),
  );
  if (topo.length > 0) await executar(TASKKILL, ['/T', '/F', ...topo.flatMap((pid) => ['/PID', String(pid)])]);
  avisar({ t: 'varreu', motivo, raizes: raizes.length, arvores: topo.length });
}

function doPapel(papel: Papel): Alvo[] {
  return [...alvos.values()].filter((alvo) => alvo.papel === papel);
}

async function principalMorreu(motivo: string): Promise<void> {
  if (varrendo) return;
  varrendo = true;
  observacao.pararTudo();
  await encerrarArvores([...doPapel('shell'), ...doPapel('terminais')], motivo);
  process.exit(0);
}

async function terminaisMorreu(): Promise<void> {
  if (varrendo) return;
  varrendo = true;
  const shells = doPapel('shell');
  for (const alvo of doPapel('terminais')) alvos.delete(alvo.pid);
  await encerrarArvores(shells, 'terminais-morreu');
  varrendo = false;
}

function conferirVivos(): void {
  if (varrendo) return;
  const principal = doPapel('principal')[0];
  if (principal && !vivo(principal.pid)) void principalMorreu('principal-morreu');
  else if (doPapel('terminais').some((alvo) => !vivo(alvo.pid))) void terminaisMorreu();
}

function aoReceber(linha: string): void {
  let mensagem: { t?: unknown; papel?: unknown; pid?: unknown; desde?: unknown; ate?: unknown; filhosAte?: unknown };
  try {
    mensagem = JSON.parse(linha) as typeof mensagem;
  } catch {
    return;
  }
  const pid = mensagem.pid;
  if (typeof pid !== 'number' || !Number.isInteger(pid) || pid <= 0) return;
  switch (mensagem.t) {
    case 'registrar':
      if (mensagem.papel === 'principal' || mensagem.papel === 'terminais' || mensagem.papel === 'shell') {
        const desde = typeof mensagem.desde === 'number' ? mensagem.desde : Date.now() - 2000;
        const ate = typeof mensagem.ate === 'number' ? mensagem.ate : Date.now() + 2000;
        const filhosAte = typeof mensagem.filhosAte === 'number' ? { filhosAte: mensagem.filhosAte } : {};
        alvos.set(pid, { papel: mensagem.papel, pid, criado: undefined, desde, ate, consultado: false, ...filhosAte });
        // A consulta começa já: quanto antes a fotografia, menor a chance de o processo ter morrido sem data.
        void esperarConsultas();
      }
      break;
    case 'remover':
      alvos.delete(pid);
      desobservar(pid);
      break;
    case 'observar':
      void observacao.observar(pid);
      break;
    case 'desobservar':
      observacao.desobservar(pid, true);
      break;
    case 'varrer': {
      const alvo = alvos.get(pid);
      if (alvo) void encerrarArvores([alvo], 'pedido');
      break;
    }
  }
}

const leitor = createInterface({ input: process.stdin });
leitor.on('line', aoReceber);
// O stdin fecha quando o principal morre, por qualquer motivo; é o aviso mais rápido que existe.
process.stdin.on('close', () => void principalMorreu('stdin-fechou'));
setInterval(conferirVivos, INTERVALO_DE_CONFERENCIA_MS);
avisar({ t: 'pronto' });
