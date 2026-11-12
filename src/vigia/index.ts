// Vigia: processo auxiliar único, iniciado pelo principal (electron.exe com ELECTRON_RUN_AS_NODE), que existe para
// garantir que nenhuma árvore de shell sobre quando o principal ou o processo de terminais morre sem avisar.
// Recebe pelo stdin, uma linha JSON por mensagem: registrar {papel, pid}, remover {pid}, varrer {pid}.
// Se o principal morrer (o stdin fecha ou o PID some), encerra as árvores dos shells e o processo de terminais.
// Se só o processo de terminais morrer, encerra as árvores dos shells registrados e segue vigiando.
// Nunca lê nem registra conteúdo de terminal nem variáveis de ambiente.
import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { lerFotografia, topoDasArvores, type Processo, type Raiz } from './varredura';

type Papel = 'principal' | 'terminais' | 'shell';
interface Alvo {
  papel: Papel;
  pid: number;
  criado: number | undefined;
}

const SISTEMA = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32');
const POWERSHELL = join(SISTEMA, 'WindowsPowerShell', 'v1.0', 'powershell.exe');
const TASKKILL = join(SISTEMA, 'taskkill.exe');
const INTERVALO_DE_CONFERENCIA_MS = 200;

const alvos = new Map<number, Alvo>();
let varrendo = false;
let fotografiaAgendada: NodeJS.Timeout | undefined;

function avisar(evento: Record<string, string | number>): void {
  process.stdout.write(`${JSON.stringify(evento)}\n`);
}

function executar(arquivo: string, args: string[]): Promise<string | undefined> {
  return new Promise((resolver) => {
    execFile(arquivo, args, { windowsHide: true, maxBuffer: 16 * 1024 * 1024, encoding: 'utf8' }, (erro, saida) => resolver(erro ? undefined : saida));
  });
}

/** Tabela de processos agora: PID, PID pai e data de criação em ms. `undefined` se o PowerShell falhar. */
async function fotografar(): Promise<Processo[] | undefined> {
  const comando =
    "Get-CimInstance -ClassName Win32_Process | Where-Object { $_.CreationDate } | ForEach-Object { '{0} {1} {2}' -f $_.ProcessId, $_.ParentProcessId, ([DateTimeOffset]$_.CreationDate).ToUnixTimeMilliseconds() }";
  const saida = await executar(POWERSHELL, ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', comando]);
  return saida === undefined ? undefined : lerFotografia(saida);
}

/** Completa a data de criação dos registrados que ainda não a têm, enquanto eles estão vivos. */
async function completarDatas(): Promise<void> {
  if ([...alvos.values()].every((alvo) => alvo.criado !== undefined)) return;
  const foto = await fotografar();
  if (!foto) return;
  const porPid = new Map(foto.map((processo) => [processo.pid, processo]));
  for (const alvo of alvos.values()) {
    if (alvo.criado === undefined) alvo.criado = porPid.get(alvo.pid)?.criado;
  }
}

function agendarFotografia(): void {
  clearTimeout(fotografiaAgendada);
  fotografiaAgendada = setTimeout(() => void completarDatas(), 50);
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
  const foto = await fotografar();
  if (!foto) {
    avisar({ t: 'falha', motivo: 'fotografia indisponível', alvo: motivo });
    return;
  }
  const topo = topoDasArvores(
    foto,
    raizes.map((alvo): Raiz => ({ pid: alvo.pid, criado: alvo.criado })),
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
  await completarDatas().catch(() => undefined);
  await encerrarArvores([...doPapel('shell'), ...doPapel('terminais')], motivo);
  process.exit(0);
}

async function terminaisMorreu(): Promise<void> {
  if (varrendo) return;
  varrendo = true;
  const shells = doPapel('shell');
  for (const alvo of doPapel('terminais')) alvos.delete(alvo.pid);
  for (const alvo of shells) alvos.delete(alvo.pid);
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
  let mensagem: { t?: unknown; papel?: unknown; pid?: unknown };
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
        alvos.set(pid, { papel: mensagem.papel, pid, criado: undefined });
        agendarFotografia();
      }
      break;
    case 'remover':
      alvos.delete(pid);
      break;
    case 'varrer': {
      const alvo = alvos.get(pid);
      if (alvo) {
        alvos.delete(pid);
        void encerrarArvores([alvo], 'pedido');
      }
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
