// Pasta de rede inalcançável de verdade (D-105, D-106). 192.0.2.1 é endereço de documentação (TEST-NET-1, RFC 5737):
// nunca responde. Só o processo do Mimic de teste aberto por este arquivo toca \\192.0.2.1, e isso é declarado na evidência.
// Numa máquina sem rota para lá o Windows pode falhar rápido, com outro código: vale "indisponível, com qualquer código".
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { comElectron } from '../../apoio/electron-arnes';
import { pastaTemporaria } from '../../apoio/temporaria';
import type { ResultadoDaVerificacao } from '../../../src/principal/arquivos/verificar-pasta';

const CENARIO = 'testes/apoio/cenario-sonda.ts';
const INALCANCAVEL = '\\\\192.0.2.1\\mimic-teste';
const area = pastaTemporaria('mimic-rede-');
const local = join(area, 'projeto local');
mkdirSync(local);
afterAll(() => rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }));

type Medido = { resultado: ResultadoDaVerificacao; ms: number };

describe('rede inalcançável', () => {
  it('@tempo Sonda.verificar de \\\\192.0.2.1\\mimic-teste fica indisponível em até 2.500 ms, e uma verificação local durante ela responde em até 500 ms', async () => {
    const r = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar');
      // Aquecimento: a sonda de pé antes de medir.
      const aquecimento = (await ponte.chamar('verificar', local)) as Medido;
      const durante = (await ponte.chamar('verificarDurante', INALCANCAVEL, local, 100)) as { lento: Medido; rapido: Medido };
      return { aquecimento, durante };
    });
    expect(r.aquecimento.resultado.estado).toBe('disponivel');
    expect(r.durante.lento.resultado.estado).toBe('indisponivel');
    expect(r.durante.lento.ms).toBeLessThanOrEqual(2500);
    expect(r.durante.rapido.resultado.estado).toBe('disponivel');
    expect(r.durante.rapido.ms).toBeLessThanOrEqual(500);
    console.info(`rede inalcançável: ${JSON.stringify(r.durante.lento.resultado)} em ${Math.round(r.durante.lento.ms)} ms; local em ${Math.round(r.durante.rapido.ms)} ms`);
  }, 180_000);
});
