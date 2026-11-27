// A observação de "em execução" é do supervisor (fatia 20): todo terminal que fica vivo é observado, também os que não vieram
// do IPC (o restaurador cria pelo supervisor), e a sessão do Claude de cada aba vem do arquivo do Claude Code (D-308, D-311).
// A pasta pessoal é sempre temporária: nunca o Claude real nem a pasta real.
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comElectron, type Ponte } from '../../apoio/electron-arnes';
import { dormir } from '../../apoio/processos';
import { pastaTemporaria } from '../../apoio/temporaria';

const CENARIO = 'testes/apoio/cenario-terminais.ts';
const SUBSTITUTO = resolve('testes/programas/claude-substituto.mjs');
const area = pastaTemporaria('mimic-observar-supervisor-');
const pasta = join(area, 'projeto');
mkdirSync(pasta);
const casa = mkdtempSync(join(tmpdir(), 'mimic-casa-teste-'));
const antes = process.env.USERPROFILE;
beforeAll(() => {
  process.env.USERPROFILE = casa;
});
afterAll(() => {
  if (antes === undefined) delete process.env.USERPROFILE;
  else process.env.USERPROFILE = antes;
  rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  rmSync(casa, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
});

async function esperarSessao(ponte: Ponte, id: string, esperada: (valor: string | null) => boolean, prazoMs: number): Promise<string | null> {
  const limite = Date.now() + prazoMs;
  let valor = (await ponte.chamar('sessaoDoClaude', id)) as string | null;
  while (!esperada(valor) && Date.now() < limite) {
    await dormir(200);
    valor = (await ponte.chamar('sessaoDoClaude', id)) as string | null;
  }
  return valor;
}

describe('observação no supervisor', () => {
  it('todo terminal que fica vivo é observado, também os que não vieram do IPC', async () => {
    const r = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar', { pastaProjeto: pasta, mecanismos: { vigia: true } });
      const id = (await ponte.chamar('criarSemObservar')) as string;
      const primeiro = await ponte.chamar('esperarEmExecucao', id, false, 0, 15_000);
      return { primeiro, historico: (await ponte.chamar('historicoEmExecucao', id)) as { valor: boolean }[] };
    });
    expect(r.primeiro, 'nenhum aviso de "parado" chegou sem ninguém pedir a observação').not.toBeNull();
    expect(r.historico.map((aviso) => aviso.valor)).toEqual([false]);
  }, 120_000);

  it('a sessão do Claude da aba vem do arquivo do pid certo, troca no mesmo pid, e some 3 s depois de o Claude sair', async () => {
    const r = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar', { pastaProjeto: pasta, mecanismos: { vigia: true } });
      const id = (await ponte.chamar('criarSemObservar')) as string;
      await ponte.chamar('esperarTexto', id, 'PS ', 20_000);
      await ponte.chamar('escrever', id, `node "${SUBSTITUTO}"\r`);
      const primeira = await esperarSessao(ponte, id, (v) => v !== null, 20_000);
      const arquivos = readdirSync(join(casa, '.claude', 'sessions'));
      const doArquivo = arquivos.length === 1 ? (JSON.parse(readFileSync(join(casa, '.claude', 'sessions', arquivos[0]!), 'utf8')) as { sessionId: string }).sessionId : null;
      writeFileSync(join(casa, 'claude-trocar'), '');
      const trocada = await esperarSessao(ponte, id, (v) => v !== null && v !== primeira, 10_000);
      writeFileSync(join(casa, 'claude-sair'), '');
      const limpa = await esperarSessao(ponte, id, (v) => v === null, 15_000);
      return { primeira, doArquivo, trocada, limpa, arquivos: arquivos.length };
    });
    expect(r.arquivos).toBe(1);
    expect(r.primeira).toBe(r.doArquivo);
    expect(r.trocada).not.toBe(r.primeira);
    expect(r.trocada).not.toBeNull();
    expect(r.limpa).toBeNull();
  }, 120_000);
});
