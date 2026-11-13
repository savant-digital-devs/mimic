// Prova da detecção de "em execução" (tarefa 6, D-112): o vigia pergunta ao Windows, uma vez por segundo, quais processos
// estão ligados ao console de cada shell observado (lista de processos do console, pelo binário do node-pty).
// Critérios: shell parado -> false; `node dorme.mjs` -> true em até 2 s e false em até 2 s depois do fim; encerrar
// terminais observados não derruba o vigia; com 15 shells por 60 s, a CPU somada do vigia, do aumento dos hospedeiros de
// console (OpenConsole/conhost, que atendem a consulta) e do aumento de WmiPrvSE.exe fica abaixo de 3% de um núcleo.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { cpuGastaMs, cpuGastaPorNomeMs, duracaoMs, lerCpu, type LeituraDeCpu } from '../../apoio/cpu';
import { comElectron, copiarProgramas, type Ponte } from '../../apoio/electron-arnes';
import { dormir } from '../../apoio/processos';
import { pastaTemporaria } from '../../apoio/temporaria';

const CENARIO = 'testes/apoio/cenario-terminais.ts';
const SEM_PERFIL = ['-NoProfile', '-NoLogo'];
const LIMITE_DE_LATENCIA_MS = 2000;
const LIMITE_DE_CPU = 0.03;
const CICLOS = 20;
const POR_CICLO = 4;
const area = pastaTemporaria('mimic-descendentes-');
const pasta = join(area, 'pasta com espaço e ação');
mkdirSync(pasta);
const PROGRAMAS = copiarProgramas(area);
const DORME = join(PROGRAMAS, 'dorme.mjs');
afterAll(() => rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }));

type Pids = { principal: number; terminais: number | null; vigia: number | null; shells: Record<string, number> };

async function agora(ponte: Ponte): Promise<number> {
  return (await ponte.chamar('instante')) as number;
}

async function esperarAviso(ponte: Ponte, id: string, valor: boolean, apos: number, prazoMs: number): Promise<number | null> {
  return (await ponte.chamar('esperarEmExecucao', id, valor, apos, prazoMs)) as number | null;
}

async function abrir(ponte: Ponte): Promise<{ id: string; pid: number }> {
  await ponte.chamar('iniciar', { pastaProjeto: pasta, mecanismos: { vigia: true } });
  const criado = (await ponte.chamar('criar', { args: SEM_PERFIL })) as { id: string; pid: number };
  await ponte.chamar('observar', criado.id);
  return criado;
}

/** CPU (ms) dos hospedeiros de console: são eles que atendem cada AttachConsole/GetConsoleProcessList. */
function hospedeiros(antes: LeituraDeCpu, depois: LeituraDeCpu): number {
  return cpuGastaPorNomeMs(antes, depois, 'OpenConsole') + cpuGastaPorNomeMs(antes, depois, 'conhost');
}

describe('detecção de "em execução"', () => {
  it('shell parado dá false (o hospedeiro do console e o vigia não contam) e continua false', async () => {
    const r = await comElectron(CENARIO, async (ponte) => {
      const { id } = await abrir(ponte);
      const primeiro = await esperarAviso(ponte, id, false, 0, 10_000);
      await dormir(4000);
      return { primeiro, historico: (await ponte.chamar('historicoEmExecucao', id)) as { valor: boolean }[] };
    });
    expect(r.primeiro, 'nenhum aviso de "parado" chegou').not.toBeNull();
    expect(r.historico.map((aviso) => aviso.valor)).toEqual([false]);
  }, 120_000);

  it('node dorme.mjs: true em até 2 s e false em até 2 s depois do fim', async () => {
    const r = await comElectron(
      CENARIO,
      async (ponte) => {
        const { id } = await abrir(ponte);
        await esperarAviso(ponte, id, false, 0, 10_000);
        await ponte.chamar('esperarTexto', id, 'PS ', 20_000);
        const inicio = await agora(ponte);
        // dorme.mjs recebe milissegundos: 5000 são os 5 s do plano.
        await ponte.chamar('escrever', id, `node "${DORME}" 5000; "FIM" + "-DO-DORME"\r`);
        const subiu = await esperarAviso(ponte, id, true, inicio, 10_000);
        await ponte.chamar('esperarTexto', id, 'FIM-DO-DORME', 20_000);
        const fim = await agora(ponte);
        const desceu = await esperarAviso(ponte, id, false, inicio, 10_000);
        const historico = (await ponte.chamar('historicoEmExecucao', id)) as { valor: boolean; em: number }[];
        // Desde o início: `true` e depois `false`, sem nada no meio, e o `false` só depois dos 5 s do dorme. Um `false`
        // piscando no meio do dorme daria uma latência de descida falsa (zero).
        const sequencia = historico.filter((aviso) => aviso.em >= inicio).map((aviso) => aviso.valor);
        const desceuDepoisDoDorme = desceu !== null && desceu >= inicio + 5000;
        return { subiuMs: subiu === null ? null : subiu - inicio, desceuMs: desceu === null ? null : Math.max(0, desceu - fim), sequencia, desceuDepoisDoDorme };
      },
      { marcadores: [PROGRAMAS] },
    );
    console.log(`latência: true em ${r.subiuMs} ms, false em ${r.desceuMs} ms`);
    expect(r.sequencia).toEqual([true, false]);
    expect(r.desceuDepoisDoDorme, 'o "false" chegou antes de o dorme terminar').toBe(true);
    expect(r.subiuMs, 'o aviso de "em execução" não chegou').not.toBeNull();
    expect(r.subiuMs).toBeLessThanOrEqual(LIMITE_DE_LATENCIA_MS);
    expect(r.desceuMs, 'o aviso de "parado" não chegou').not.toBeNull();
    expect(r.desceuMs).toBeLessThanOrEqual(LIMITE_DE_LATENCIA_MS);
  }, 120_000);

  it('encerrar terminais observados (com e sem programa rodando) não derruba o vigia, e a detecção continua', async () => {
    const r = await comElectron(
      CENARIO,
      async (ponte) => {
        await ponte.chamar('iniciar', { pastaProjeto: pasta, mecanismos: { vigia: true } });
        // O supervisor só sobe o processo de terminais (e com ele o vigia) no primeiro terminal: sem um terminal antes dos
        // ciclos, o PID "de antes" seria sempre null. Este fica vivo e sem observar até o fim; não entra na contagem de avisos.
        await ponte.chamar('criar', { args: SEM_PERFIL });
        const antes = ((await ponte.chamar('pids')) as Pids).vigia;
        const ciclos = (await ponte.chamar('ciclosDeEncerrar', CICLOS, POR_CICLO, `node "${DORME}" 600000`)) as { vigias: number[]; avisos: number; semPrimeiroAviso: number };
        // Depois dos ciclos, um terminal novo ainda é detectado pelo mesmo vigia.
        const { id } = (await ponte.chamar('criar', { args: SEM_PERFIL })) as { id: string };
        await ponte.chamar('observar', id);
        await esperarAviso(ponte, id, false, 0, 10_000);
        await ponte.chamar('esperarTexto', id, 'PS ', 20_000);
        const inicio = await agora(ponte);
        await ponte.chamar('escrever', id, `node "${DORME}" 4000\r`);
        const subiu = await esperarAviso(ponte, id, true, inicio, 10_000);
        const depois = ((await ponte.chamar('pids')) as Pids).vigia;
        return { antes, depois, ciclos, subiu };
      },
      { marcadores: [PROGRAMAS] },
    );
    expect(r.antes).not.toBeNull();
    expect(r.ciclos.vigias, 'o vigia caiu e foi religado durante os encerramentos').toEqual([r.antes]);
    expect(r.depois).toBe(r.antes);
    // Todo terminal foi de fato consultado (anexado) antes de ser encerrado.
    expect(r.ciclos.semPrimeiroAviso, 'terminal encerrado antes de o vigia começar a consultar o console dele').toBe(0);
    expect(r.ciclos.avisos).toBeGreaterThanOrEqual(CICLOS * POR_CICLO);
    expect(r.subiu, 'depois dos encerramentos, o dorme não foi detectado').not.toBeNull();
  }, 300_000);

  it('15 shells por 60 s: vigia + aumento dos hospedeiros de console + aumento de WmiPrvSE.exe abaixo de 3% de um núcleo', async () => {
    const medicoes: Record<string, number> = {};
    const r = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar', { pastaProjeto: pasta, mecanismos: { vigia: true } });
      const ids = (await ponte.chamar('criarVarios', 15)) as string[];
      const vigia = ((await ponte.chamar('pids')) as Pids).vigia ?? 0;
      await dormir(5000);

      // 60 s sem observar (referência dos hospedeiros de console e do WmiPrvSE.exe). O brief diz "sem o vigia"; aqui o
      // vigia está vivo mas ocioso (não consulta console nem WMI), o que dá a mesma referência para hospedeiros e WmiPrvSE.
      // A CPU do vigia na janela observando entra inteira no total, sem desconto da ociosa: a conta fica mais rígida.
      const a0 = lerCpu();
      await dormir(60_000);
      const a1 = lerCpu();

      for (const id of ids) await ponte.chamar('observar', id);
      for (const id of ids) await esperarAviso(ponte, id, false, 0, 20_000);
      await dormir(2000);
      const b0 = lerCpu();
      await dormir(60_000);
      const b1 = lerCpu();

      const janelaA = duracaoMs(a0, a1);
      const janelaB = duracaoMs(b0, b1);
      // Aumento normalizado pela duração da janela; nunca negativo (ruído não vira crédito).
      const aumento = (com: number, sem: number): number => Math.max(0, com / janelaB - sem / janelaA) * janelaB;
      medicoes.janelaSemObservarMs = janelaA;
      medicoes.janelaObservandoMs = janelaB;
      medicoes.vigiaMs = cpuGastaMs(b0, b1, vigia);
      medicoes.hospedeirosSemMs = hospedeiros(a0, a1);
      medicoes.hospedeirosComMs = hospedeiros(b0, b1);
      medicoes.hospedeirosExtraMs = aumento(medicoes.hospedeirosComMs, medicoes.hospedeirosSemMs);
      medicoes.wmiSemMs = cpuGastaPorNomeMs(a0, a1, 'WmiPrvSE');
      medicoes.wmiComMs = cpuGastaPorNomeMs(b0, b1, 'WmiPrvSE');
      medicoes.wmiExtraMs = aumento(medicoes.wmiComMs, medicoes.wmiSemMs);
      medicoes.totalMs = medicoes.vigiaMs + medicoes.hospedeirosExtraMs + medicoes.wmiExtraMs;
      medicoes.fracaoDeUmNucleo = medicoes.totalMs / janelaB;
      return { vigiaDepois: ((await ponte.chamar('pids')) as Pids).vigia, vigia };
    });
    console.log(`medição de CPU: ${JSON.stringify(medicoes)}`);
    expect(r.vigiaDepois, 'o vigia foi religado durante a medição').toBe(r.vigia);
    expect(medicoes.fracaoDeUmNucleo).toBeLessThan(LIMITE_DE_CPU);
  }, 400_000);
});
