import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { comElectron } from '../../apoio/electron-arnes';
import { aindaExistem, descendentes, dormir, fotografar, type ProcessoConferido } from '../../apoio/processos';

const CENARIO = 'testes/apoio/cenario-terminais.ts';
const SEM_PERFIL = ['-NoProfile', '-NoLogo'];

// Pasta de trabalho com espaço e acento: é o caso que quebra quem monta linha de comando na mão.
const area = mkdtempSync(join(tmpdir(), 'mimic-pty-'));
const pasta = join(area, 'pasta com espaço e ação');
mkdirSync(pasta);
afterAll(() => rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }));

type Criado = { id: string; pid: number | null; shell: string };
type Pids = { principal: number; terminais: number | null; vigia: number | null; shells: Record<string, number> };

/** Versão maior do PowerShell que o terminal vai usar, perguntada ao próprio shell: o teste não fixa o 7. */
function versaoMaiorDo(caminho: string): number {
  const saida = spawnSync(caminho, [...SEM_PERFIL, '-Command', '$PSVersionTable.PSVersion.Major'], { encoding: 'utf8' }).stdout.trim();
  return Number(saida);
}

describe('terminais pelo Electron', () => {
  it('responde ao comando em pasta com espaço e acento, na pasta pedida, e o exit leva a encerrado com código 0', async () => {
    const resultado = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar', { pastaProjeto: pasta });
      const criado = (await ponte.chamar('criar', { args: SEM_PERFIL })) as Criado;
      await ponte.chamar('escrever', criado.id, '"MIMIC-" + $PSVersionTable.PSVersion.Major + "-ação"\r');
      const respondeu = await ponte.chamar('esperarTexto', criado.id, `MIMIC-${versaoMaiorDo(criado.shell === 'pwsh' ? 'pwsh' : 'powershell')}-ação`, 30_000);
      await ponte.chamar('escrever', criado.id, '"PASTA=" + (Split-Path -Leaf (Get-Location))\r');
      const naPasta = await ponte.chamar('esperarTexto', criado.id, 'PASTA=pasta com espaço e ação', 15_000);
      await ponte.chamar('escrever', criado.id, 'exit\r');
      const encerrou = await ponte.chamar('esperarEstado', criado.id, 'encerrado', 15_000);
      const final = (await ponte.chamar('terminal', criado.id)) as { estado: string; codigoSaida?: number };
      return { shell: criado.shell, respondeu, naPasta, encerrou, final };
    });
    console.info(`shell resolvido: ${resultado.shell}`);
    expect(resultado.respondeu).toBe(true);
    expect(resultado.naPasta).toBe(true);
    expect(resultado.encerrou).toBe(true);
    expect(resultado.final).toEqual({ estado: 'encerrado', codigoSaida: 0 });
  }, 240_000);

  it('escrever depois do fim do terminal não derruba o processo de terminais', async () => {
    const resultado = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar', { pastaProjeto: pasta });
      const primeiro = (await ponte.chamar('criar', { args: SEM_PERFIL })) as Criado;
      const antes = (await ponte.chamar('pids')) as Pids;
      await ponte.chamar('escrever', primeiro.id, 'exit\r');
      await ponte.chamar('esperarEstado', primeiro.id, 'encerrado', 15_000);
      // Pelo supervisor (ignorado) e direto pela porta da interface, que já não tem o terminal (recusado).
      await ponte.chamar('escrever', primeiro.id, 'depois do fim\r');
      const respostas = (await ponte.chamar('enviarPelaInterface', primeiro.id, { tipo: 'escrever', terminalId: primeiro.id, dados: 'depois do fim\r' })) as { tipo: string }[];
      const depois = (await ponte.chamar('pids')) as Pids;
      // O processo de terminais continua atendendo.
      const segundo = (await ponte.chamar('criar', { args: SEM_PERFIL })) as Criado;
      await ponte.chamar('escrever', segundo.id, '"VIVO-" + (1+1)\r');
      const atendeu = await ponte.chamar('esperarTexto', segundo.id, 'VIVO-2', 30_000);
      return { antes: antes.terminais, depois: depois.terminais, respostas, atendeu };
    });
    expect(resultado.antes).not.toBeNull();
    expect(resultado.depois).toBe(resultado.antes);
    expect(resultado.respostas.map((r) => r.tipo)).toContain('recusada');
    expect(resultado.atendeu).toBe(true);
  }, 240_000);

  it('criar e encerrar 20 terminais em sequência não deixa processo', async () => {
    const resultado = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar', { pastaProjeto: pasta });
      const primeiro = (await ponte.chamar('criar', { args: SEM_PERFIL, conceder: false })) as Criado;
      const { terminais } = (await ponte.chamar('pids')) as Pids;
      const raiz = { pid: terminais ?? 0, criado: criadoDe(terminais ?? 0) };
      await ponte.chamar('encerrar', primeiro.id);
      const shells: ProcessoConferido[] = [];
      for (let i = 0; i < 20; i++) {
        const criado = (await ponte.chamar('criar', { args: SEM_PERFIL, conceder: false })) as Criado;
        // O Windows reaproveita PID de processo que já saiu: o shell é identificado por PID e data de criação, lida enquanto vive.
        shells.push({ pid: criado.pid ?? 0, criado: criado.pid ? criadoDe(criado.pid) : 0 });
        await ponte.chamar('encerrar', criado.id);
        if (!(await ponte.chamar('esperarEstado', criado.id, 'encerrado', 15_000))) throw new Error(`o terminal ${i} não encerrou`);
      }
      // Os auxiliares do ConPTY podem levar uma fração de segundo para sair depois do shell.
      let fim = descendentes(fotografar(), raiz).length;
      for (let tentativa = 0; fim > 0 && tentativa < 10; tentativa++) {
        await dormir(300);
        fim = descendentes(fotografar(), raiz).length;
      }
      return { shells, fim };
    });
    expect(resultado.shells).toHaveLength(20);
    // 20 shells distintos de verdade: PID sozinho pode se repetir entre processos sequenciais, PID com data de criação não.
    expect(new Set(resultado.shells.map((s) => `${s.pid}@${s.criado}`)).size).toBe(20);
    expect(resultado.shells.every((s) => s.pid > 0 && s.criado > 0)).toBe(true);
    // O processo de terminais não ficou com filho nenhum, e nenhum dos 20 shells está vivo depois que o Electron fechou.
    expect(resultado.fim).toBe(0);
    expect(aindaExistem(resultado.shells)).toEqual([]);
  }, 400_000);

  it('pela porta da interface: criar, escrever em terminal não concedido, campo desconhecido e lote acima de 1 MiB são recusados', async () => {
    const resultado = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar', { pastaProjeto: pasta });
      const a = (await ponte.chamar('criar', { args: SEM_PERFIL })) as Criado;
      const b = (await ponte.chamar('criar', { args: SEM_PERFIL })) as Criado;
      const { terminais } = (await ponte.chamar('pids')) as Pids;
      const filhosAntes = descendentes(fotografar(), { pid: terminais ?? 0, criado: criadoDe(terminais ?? 0) }).length;

      const enviar = async (mensagem: unknown) => (await ponte.chamar('enviarPelaInterface', a.id, mensagem)) as { tipo: string; motivo?: string }[];
      const criar = await enviar({ tipo: 'criar', terminalId: 'novo', caminho: 'C:\\Windows\\System32\\cmd.exe', args: [], pasta: 'C:\\', env: {}, colunas: 80, linhas: 24 });
      const encerrar = await enviar({ tipo: 'encerrar', terminalId: a.id });
      const naoConcedido = await enviar({ tipo: 'escrever', terminalId: b.id, dados: '"NAO-" + "DEVE-APARECER"\r' });
      const campoExtra = await enviar({ tipo: 'escrever', terminalId: a.id, dados: '"CAMPO-" + "EXTRA"\r', extra: 1 });
      const lote = await enviar({ tipo: 'escrever', terminalId: a.id, dados: 'a'.repeat(1_048_576 + 1) });
      // Fronteira: exatamente 1 MiB é aceito (nenhuma recusa antes da sentinela). Fica por último: o shell recebe 1 MiB de texto.
      const exatamenteUmMiB = await enviar({ tipo: 'escrever', terminalId: a.id, dados: 'a'.repeat(1_048_576) });

      // Controle: o que é permitido continua funcionando, pela porta de cada um.
      await ponte.chamar('enviarPelaInterface', b.id, { tipo: 'escrever', terminalId: b.id, dados: '"PODE-" + "APARECER"\r' });
      const controle = await ponte.chamar('esperarTexto', b.id, 'PODE-APARECER', 20_000);
      const filhosDepois = descendentes(fotografar(), { pid: terminais ?? 0, criado: criadoDe(terminais ?? 0) }).length;
      return {
        criar,
        encerrar,
        naoConcedido,
        campoExtra,
        lote,
        exatamenteUmMiB,
        controle,
        filhosAntes,
        filhosDepois,
        saidaDeB: (await ponte.chamar('saida', b.id)) as string,
        saidaDeA: (await ponte.chamar('saida', a.id)) as string,
        estadoDeA: await ponte.chamar('terminal', a.id),
      };
    });
    for (const recusa of [resultado.criar, resultado.encerrar, resultado.naoConcedido, resultado.campoExtra, resultado.lote]) {
      expect(recusa.map((r) => r.tipo)).toEqual(['recusada']);
      // A recusa diz o tipo do problema, nunca devolve o conteúdo recebido.
      expect(recusa[0]?.motivo).not.toMatch(/DEVE-APARECER|EXTRA|aaaa|extra/i);
    }
    expect(resultado.exatamenteUmMiB).toEqual([]);
    expect(resultado.controle).toBe(true);
    expect(resultado.saidaDeB).not.toContain('DEVE-APARECER');
    expect(resultado.saidaDeA).not.toContain('EXTRA');
    expect(resultado.filhosDepois).toBe(resultado.filhosAntes);
    expect(resultado.estadoDeA).toMatchObject({ estado: 'vivo' });
  }, 240_000);
});

/** Data de criação de um processo vivo, pela fotografia. */
function criadoDe(pid: number): number {
  const achado = fotografar().find((p) => p.pid === pid);
  if (!achado) throw new Error(`o processo ${pid} não existe`);
  return achado.criado;
}
