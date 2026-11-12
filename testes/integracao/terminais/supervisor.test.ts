// Corridas do supervisor e proteções do vigia (rodada de correção 1 da tarefa 4).
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { afterAll, describe, expect, it } from 'vitest';
import { comElectron, empacotar } from '../../apoio/electron-arnes';
import { aindaExistem, descendentes, dormir, fotografar, matarConferidos, pidVivo, type ProcessoConferido } from '../../apoio/processos';

const CENARIO = 'testes/apoio/cenario-terminais.ts';
const SEM_PERFIL = ['-NoProfile', '-NoLogo'];
const DORME = resolve('testes', 'programas', 'dorme.mjs');
// Processos alheios de controle não podem ter o caminho de testes/programas na linha de comando: o arnês recolhe esses.
const ALHEIO = ['-e', 'setTimeout(() => undefined, 600000)'];
const area = mkdtempSync(join(tmpdir(), 'mimic-supervisor-'));
const pasta = join(area, 'pasta com espaço e ação');
mkdirSync(pasta);
afterAll(() => rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }));

type Criado = { id: string; pid: number | null };
type Pids = { principal: number; terminais: number | null; vigia: number | null; shells: Record<string, number> };

function conferido(pid: number, foto = fotografar()): ProcessoConferido {
  const achado = foto.find((p) => p.pid === pid);
  if (!achado) throw new Error(`o processo ${pid} não existe`);
  return { pid, criado: achado.criado };
}

async function esperarMorrer(pid: number, prazoMs: number): Promise<boolean> {
  const limite = Date.now() + prazoMs;
  while (Date.now() < limite) {
    if (!pidVivo(pid)) return true;
    await dormir(25);
  }
  return !pidVivo(pid);
}

describe('supervisor: corridas', () => {
  it('encerrar durante a criação pendente não é descartado: nenhum shell nasce e o terminal termina encerrado', async () => {
    const r = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar', { pastaProjeto: pasta });
      const resultado = (await ponte.chamar('corridaCriarEncerrar')) as { criacao: string; estado: string; shells: number[] };
      const pids = (await ponte.chamar('pids')) as Pids;
      const filhos = pids.terminais === null ? 0 : descendentes(fotografar(), conferido(pids.terminais)).length;
      return { ...resultado, filhos };
    });
    expect(r.criacao).toMatch(/encerrado antes de iniciar/);
    expect(r.estado).toBe('encerrado');
    expect(r.shells).toEqual([]);
    expect(r.filhos).toBe(0);
  }, 180_000);

  it('criação que estoura o prazo vira falha, rejeita, e o shell que nasce depois é encerrado', async () => {
    const r = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar', { pastaProjeto: pasta, prazoDeInicioMs: 1 });
      const resultado = (await ponte.chamar('criarEstourandoPrazo')) as { mensagem: string; estado: string; pidTardio: number | null };
      const morreu = resultado.pidTardio === null ? false : await esperarMorrer(resultado.pidTardio, 15_000);
      return { ...resultado, morreu };
    });
    expect(r.mensagem).toMatch(/não iniciou a tempo/);
    expect(r.estado).toBe('falha');
    expect(r.pidTardio).not.toBeNull();
    expect(r.morreu).toBe(true);
  }, 180_000);

  it('processo de terminais que não sobe: o registro vira falha e não fica iniciando para sempre', async () => {
    const r = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar', { pastaProjeto: pasta, caminhoTerminais: join(area, 'nao-existe.cjs') });
      return (await ponte.chamar('criarSemUtilidade')) as { mensagem: string; estado: string };
    });
    expect(r.mensagem).not.toBe('criou');
    expect(r.estado).toBe('falha');
  }, 180_000);
});

describe('vigia', () => {
  it('terminal fechado logo depois de criado, 10 vezes: nada sobra e um processo alheio sem relação não é tocado', async () => {
    const alheio = spawn(process.execPath, ALHEIO, { stdio: 'ignore', windowsHide: true });
    const alvoAlheio = conferido(alheio.pid ?? 0);
    try {
      const r = await comElectron(CENARIO, async (ponte) => {
        await ponte.chamar('iniciar', { pastaProjeto: pasta, mecanismos: { vigia: true } });
        const shells: number[] = [];
        for (let i = 0; i < 10; i++) {
          const criado = (await ponte.chamar('criar', { args: SEM_PERFIL, conceder: false })) as Criado;
          shells.push(criado.pid ?? 0);
          await ponte.chamar('encerrar', criado.id);
        }
        // Dá tempo às varreduras do vigia (cada uma leva cerca de 1 s).
        await dormir(4000);
        const pids = (await ponte.chamar('pids')) as Pids;
        const filhos = pids.terminais === null ? -1 : descendentes(fotografar(), conferido(pids.terminais)).length;
        return { shells, filhos };
      });
      expect(r.shells.every((pid) => pid > 0)).toBe(true);
      expect(r.shells.filter(pidVivo)).toEqual([]);
      expect(r.filhos).toBe(0);
      expect(aindaExistem([alvoAlheio])).toHaveLength(1);
    } finally {
      matarConferidos([alvoAlheio]);
    }
  }, 300_000);

  it('o vigia, sozinho: raiz que morreu antes de a data chegar tem os órfãos varridos, e PID vivo sem data conferida não é morto', async () => {
    const pacote = await empacotar(CENARIO);
    const criados: ProcessoConferido[] = [];
    const filhos: ChildProcess[] = [];
    try {
      // P cria C (que dorme) e sai na hora: C fica órfão de uma raiz morta.
      const antes = Date.now();
      const pai = spawn(
        process.execPath,
        ['-e', `const c = require('node:child_process').spawn(process.execPath, [${JSON.stringify(DORME)}], { stdio: 'ignore', detached: true }); console.log(c.pid); setTimeout(() => process.exit(0), 300);`],
        { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true },
      );
      const pidDoPai = pai.pid ?? 0;
      const pidDoOrfao = await new Promise<number>((resolver) => createInterface({ input: pai.stdout }).once('line', (linha) => resolver(Number(linha))));
      await new Promise<void>((resolver) => pai.once('exit', () => resolver()));
      // Alheios: um vivo qualquer, e um vivo registrado com limite no futuro (a data não confere).
      const alheio = spawn(process.execPath, ALHEIO, { stdio: 'ignore', windowsHide: true });
      const registradoSemData = spawn(process.execPath, ALHEIO, { stdio: 'ignore', windowsHide: true });
      filhos.push(alheio, registradoSemData);
      const foto = fotografar();
      criados.push(conferido(pidDoOrfao, foto), conferido(alheio.pid ?? 0, foto), conferido(registradoSemData.pid ?? 0, foto));

      const vigia = spawn(process.execPath, [pacote.vigia], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
      filhos.push(vigia);
      vigia.stdin.on('error', () => undefined);
      const varreu = new Promise<void>((resolver) => createInterface({ input: vigia.stdout }).on('line', (linha) => (linha.includes('"varreu"') ? resolver() : undefined)));
      const enviar = (m: Record<string, unknown>) => vigia.stdin.write(`${JSON.stringify(m)}\n`);
      enviar({ t: 'registrar', papel: 'shell', pid: pidDoPai, desde: antes - 2000 });
      enviar({ t: 'registrar', papel: 'shell', pid: registradoSemData.pid, desde: Date.now() + 600_000 });
      enviar({ t: 'varrer', pid: pidDoPai });
      await varreu;
      enviar({ t: 'varrer', pid: registradoSemData.pid });
      await dormir(4000);

      expect(await esperarMorrer(pidDoOrfao, 5000)).toBe(true);
      expect(aindaExistem([criados[1] as ProcessoConferido, criados[2] as ProcessoConferido])).toHaveLength(2);
      vigia.stdin.end();
    } finally {
      matarConferidos(criados);
      for (const filho of filhos) {
        if (filho.exitCode !== null || filho.pid === undefined) continue;
        try {
          matarConferidos([conferido(filho.pid)]);
        } catch {
          // Já saiu.
        }
      }
    }
  }, 120_000);

  it('se o vigia morrer, o supervisor religa, reenvia os registros e a proteção volta a funcionar', async () => {
    const dorme = DORME;
    const r = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar', { pastaProjeto: pasta, mecanismos: { vigia: true } });
      const criado = (await ponte.chamar('criar', { args: SEM_PERFIL })) as Criado;
      // Filho do shell em console próprio: só o vigia o alcança.
      await ponte.chamar('escrever', criado.id, `$f = Start-Process node -ArgumentList '"${dorme}"' -WindowStyle Hidden -PassThru; "FILHO=" + $f.Id + "="\r`);
      await ponte.chamar('esperarTexto', criado.id, '=\r\n', 30_000);
      const saida = (await ponte.chamar('saida', criado.id)) as string;
      const filho = conferido(Number(/FILHO=(\d+)=/.exec(saida)?.[1]));

      const antigo = (await ponte.chamar('matarVigia')) as number;
      let novo: number | null = null;
      const limite = Date.now() + 20_000;
      while (Date.now() < limite) {
        novo = ((await ponte.chamar('pids')) as Pids).vigia;
        if (novo !== null && novo !== antigo) break;
        await dormir(50);
      }
      const { terminais } = (await ponte.chamar('pids')) as Pids;
      const utilidade = conferido(terminais ?? 0);
      process.kill(utilidade.pid);
      const t0 = performance.now();
      const morreu = await esperarMorrer(filho.pid, 3000);
      const ms = Math.round(performance.now() - t0);
      matarConferidos([filho]);
      return { antigo, novo, morreu, ms };
    });
    expect(r.novo).not.toBeNull();
    expect(r.novo).not.toBe(r.antigo);
    expect(r.morreu, `o filho fora do pseudoterminal sobreviveu (${r.ms} ms)`).toBe(true);
  }, 300_000);
});
