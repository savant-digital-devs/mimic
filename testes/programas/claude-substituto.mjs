// Substituto do Claude Code nos testes (plano 20). Chamado por bin-claude\claude.cmd, que o artefato de teste põe à frente do
// PATH dos terminais. Grava <USERPROFILE>\.claude\sessions\<pid>.json com { pid, sessionId, procStart } como o Claude real
// (procStart = a criação deste processo em FILETIME UTC, em dígitos, D-311; sessionId = o de --resume ou um uuid novo),
// acrescenta { pid, args } a <USERPROFILE>\claude-registro.jsonl e, com -p, sai com 0. Senão fica rodando: sai com 0 quando
// aparece <USERPROFILE>\claude-sair e reescreve o sessionId (mesmo pid) quando aparece <USERPROFILE>\claude-trocar; cada sinal
// é consumido por quem o vê. O arquivo grava `status` (padrão "busy"); com <USERPROFILE>\claude-status (busy, idle ou
// waiting; waiting leva waitingFor "input needed") regrava com esse status, no mesmo pid e procStart, e apaga o sinal. Recusa rodar na pasta pessoal real.
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { userInfo } from 'node:os';
import { join, resolve } from 'node:path';

const pessoal = process.env.USERPROFILE;
if (!pessoal) {
  console.error('claude-substituto: sem USERPROFILE');
  process.exit(2);
}
if (resolve(pessoal).toLowerCase() === resolve(userInfo().homedir).toLowerCase()) {
  console.error('claude-substituto: USERPROFILE é a pasta pessoal real; os testes usam uma temporária');
  process.exit(3);
}

const args = process.argv.slice(2);
const indiceDoResume = args.indexOf('--resume');
let sessionId = indiceDoResume >= 0 && args[indiceDoResume + 1] ? args[indiceDoResume + 1] : randomUUID();

// A criação deste processo como o Windows a guarda (Process.StartTime.ToFileTimeUtc(), D-311).
const criacao = spawnSync('pwsh', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', `[Diagnostics.Process]::GetProcessById(${process.pid}).StartTime.ToFileTimeUtc()`], { encoding: 'utf8', windowsHide: true });
const procStart = criacao.stdout.trim();
if (criacao.status !== 0 || !/^\d+$/.test(procStart)) {
  console.error(`claude-substituto: não leu a criação do processo: ${criacao.stderr}`);
  process.exit(4);
}

const pastaDasSessoes = join(pessoal, '.claude', 'sessions');
mkdirSync(pastaDasSessoes, { recursive: true });
let status = 'busy';
const gravarSessao = () => {
  const sessao = { pid: process.pid, sessionId, procStart, status, ...(status === 'waiting' ? { waitingFor: 'input needed' } : {}) };
  writeFileSync(join(pastaDasSessoes, `${process.pid}.json`), JSON.stringify(sessao));
};
gravarSessao();
appendFileSync(join(pessoal, 'claude-registro.jsonl'), `${JSON.stringify({ pid: process.pid, args })}\n`);

if (args.includes('-p')) process.exit(0);

console.log('substituto do claude rodando');
const sair = join(pessoal, 'claude-sair');
const trocar = join(pessoal, 'claude-trocar');
const sinalDeStatus = join(pessoal, 'claude-status');
setInterval(() => {
  if (existsSync(sair)) {
    rmSync(sair, { force: true });
    process.exit(0);
  }
  if (existsSync(trocar)) {
    rmSync(trocar, { force: true });
    sessionId = randomUUID();
    gravarSessao();
  }
  if (existsSync(sinalDeStatus)) {
    let pedido;
    try {
      pedido = readFileSync(sinalDeStatus, 'utf8').trim();
    } catch {
      return;
    }
    // Sinal vazio é escrita em andamento: espera a próxima volta.
    if (pedido === '') return;
    rmSync(sinalDeStatus, { force: true });
    if (['busy', 'idle', 'waiting'].includes(pedido)) {
      status = pedido;
      gravarSessao();
    }
  }
}, 100);
