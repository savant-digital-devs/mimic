// Contrapressão da saída: um terminal que despeja sem parar não enche a memória da interface. Quando uma interface
// acumula mais de 1 MiB sem confirmar a leitura, o processo de terminais pausa o pseudoterminal; ao confirmar, ele corre.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { comElectron, copiarProgramas } from '../../apoio/electron-arnes';
import { dormir } from '../../apoio/processos';
import { argumentosParaPrograma } from '../../apoio/terminais-na-interface';

const CENARIO = 'testes/apoio/cenario-terminais.ts';
const MIB = 1024 * 1024;

const area = mkdtempSync(join(tmpdir(), 'mimic-contrapressao-'));
const PROGRAMAS = copiarProgramas(area);
afterAll(() => rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }));

type Resposta = { tipo: string; motivo?: string }[];

describe('contrapressão da saída do terminal', () => {
  it('`consumido` forjado (negativo, zero, acima de 16 MiB, de terminal não concedido) é recusado e nada trava', async () => {
    const resultado = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar', { pastaProjeto: area });
      const a = (await ponte.chamar('criar', { args: ['-NoProfile', '-NoLogo'] })) as { id: string };
      const b = (await ponte.chamar('criar', { args: ['-NoProfile', '-NoLogo'] })) as { id: string };
      const enviar = async (mensagem: unknown) => (await ponte.chamar('enviarPelaInterface', a.id, mensagem)) as Resposta;
      const recusas = {
        negativo: await enviar({ tipo: 'consumido', terminalId: a.id, bytes: -1 }),
        zero: await enviar({ tipo: 'consumido', terminalId: a.id, bytes: 0 }),
        enorme: await enviar({ tipo: 'consumido', terminalId: a.id, bytes: 16_777_217 }),
        naoConcedido: await enviar({ tipo: 'consumido', terminalId: b.id, bytes: 10 }),
      };
      // Válido, mas sem nada pendente: aceito e sem efeito (a fila nunca fica negativa).
      const valido = await enviar({ tipo: 'consumido', terminalId: a.id, bytes: 16_777_216 });
      await ponte.chamar('escrever', a.id, '"AINDA-" + "VIVO"' + String.fromCharCode(13));
      return { recusas, valido, vivo: await ponte.chamar('esperarTexto', a.id, 'AINDA-VIVO', 20_000) };
    });
    for (const [nome, recusa] of Object.entries(resultado.recusas)) expect(recusa.map((r) => r.tipo), nome).toEqual(['recusada']);
    expect(resultado.valido).toEqual([]);
    expect(resultado.vivo).toBe(true);
  }, 120_000);

  it('sem confirmação de leitura o terminal para perto de 1 MiB; confirmando, a rajada de 16 MiB chega inteira', async () => {
    const resultado = await comElectron(
      CENARIO,
      async (ponte) => {
        await ponte.chamar('iniciar', { pastaProjeto: area });
        const criado = (await ponte.chamar('criar', { args: argumentosParaPrograma(PROGRAMAS, 'rajada.mjs', 16), leitorLento: true })) as { id: string };

        // Dá tempo de sobra para os 16 MiB chegarem se nada segurasse a saída.
        await dormir(6000);
        const primeira = (await ponte.chamar('caracteresRecebidos', criado.id)) as number;
        await dormir(3000);
        const segunda = (await ponte.chamar('caracteresRecebidos', criado.id)) as number;
        const terminouSemLer = (await ponte.chamar('esperarTexto', criado.id, 'FIM', 100)) as boolean;

        await ponte.chamar('passarAConfirmar', criado.id);
        const terminou = (await ponte.chamar('esperarTexto', criado.id, 'FIM', 90_000)) as boolean;
        const total = (await ponte.chamar('caracteresRecebidos', criado.id)) as number;
        return { primeira, segunda, terminouSemLer, terminou, total };
      },
      { marcadores: [PROGRAMAS] },
    );
    // Parou: mais de 1 MiB chegou (foi o que passou do limite) mas bem menos que a rajada, e parou de crescer.
    expect(resultado.primeira).toBeGreaterThan(MIB);
    expect(resultado.primeira).toBeLessThan(3 * MIB);
    expect(resultado.segunda - resultado.primeira).toBeLessThan(64 * 1024);
    expect(resultado.terminouSemLer).toBe(false);
    // Retomou: a rajada inteira chegou, até a última linha.
    expect(resultado.terminou).toBe(true);
    expect(resultado.total).toBeGreaterThanOrEqual(16 * MIB);
  }, 240_000);
});
