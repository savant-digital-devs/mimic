// Sonda de pastas (D-106) com o Electron de verdade: utilityProcess só existe dentro dele. Os caminhos "mudos" são
// simulados na própria sonda (MIMIC_TESTE_PASTAS_MUDAS, lida só no artefato de teste): ela nunca responde a eles.
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { comElectron } from '../../apoio/electron-arnes';
import { dormir, pidVivo } from '../../apoio/processos';
import { pastaTemporaria } from '../../apoio/temporaria';
import type { EstadoDaSonda } from '../../../src/principal/projetos/sonda';
import type { ResultadoDaVerificacao } from '../../../src/principal/arquivos/verificar-pasta';

const CENARIO = 'testes/apoio/cenario-sonda.ts';
const area = pastaTemporaria('mimic-sonda-');
const local = join(area, 'projeto local');
mkdirSync(local);
// Caminhos que não existem no disco: a sonda nunca chega a tocá-los, porque estão na lista de mudos.
const MUDOS = [1, 2, 3, 4, 5].map((n) => join(area, `muda-${n}`));
afterAll(() => rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }));

type Medido = { resultado: ResultadoDaVerificacao; ms: number };

/** Espera todos os PIDs morrerem (a sonda descartada pode demorar um pouco a sair do sistema). */
async function todosMorrem(pids: number[], prazoMs: number): Promise<number[]> {
  const limite = Date.now() + prazoMs;
  let vivos = pids.filter(pidVivo);
  while (vivos.length > 0 && Date.now() < limite) {
    await dormir(50);
    vivos = vivos.filter(pidVivo);
  }
  return vivos;
}

describe('sonda de pastas', () => {
  it('@tempo cinco caminhos mudos e uma pasta local juntos: a local em até 500 ms, os mudos com TEMPO_ESGOTADO entre 2.000 e 2.500 ms; a sonda presa é descartada', async () => {
    const r = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar', { mudas: MUDOS });
      // Aquecimento: a primeira verificação sobe a sonda; a medida é com ela de pé.
      const aquecimento = (await ponte.chamar('verificar', local)) as Medido;
      const juntos = (await ponte.chamar('verificarJuntos', [...MUDOS, local])) as Medido[];
      const depois = (await ponte.chamar('estado')) as EstadoDaSonda;
      const nova = (await ponte.chamar('verificar', local)) as Medido;
      const final = (await ponte.chamar('estado')) as EstadoDaSonda;
      return { aquecimento, juntos, depois, nova, final };
    });
    console.info(`sonda: aquecimento ${Math.round(r.aquecimento.ms)} ms; juntos ${r.juntos.map((j) => Math.round(j.ms)).join(', ')} ms`);
    expect(r.aquecimento.resultado.estado).toBe('disponivel');
    const doLocal = r.juntos[5] as Medido;
    expect(doLocal.resultado.estado).toBe('disponivel');
    expect(doLocal.ms).toBeLessThanOrEqual(500);
    for (const mudo of r.juntos.slice(0, 5)) {
      expect(mudo.resultado).toEqual({ estado: 'indisponivel', codigo: 'TEMPO_ESGOTADO' });
      expect(mudo.ms).toBeGreaterThanOrEqual(2000);
      expect(mudo.ms).toBeLessThanOrEqual(2500);
    }
    // Pedido estourado sem nenhum outro em andamento: nenhum processo de sonda fica de pé sem estar encerrando.
    expect(r.depois.processos.filter((p) => !p.encerrando)).toEqual([]);
    expect(r.nova.resultado.estado).toBe('disponivel');
    expect(r.final.processos.filter((p) => !p.encerrando)).toHaveLength(1);
    // O processo descartado sai de fato.
    expect(await todosMorrem(r.depois.processos.map((p) => p.pid), 10_000)).toEqual([]);
  }, 180_000);

  it('vinte "Tentar de novo" seguidos num caminho mudo deixam no máximo um processo de sonda vivo e não encerrando', async () => {
    const [mudo] = MUDOS as [string];
    const r = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar', { mudas: MUDOS });
      // Cada um esperado até estourar (limite curto, para o teste não levar 40 s): a cada estouro a sonda é trocada.
      const seguidos = (await ponte.chamar('tentarDeNovo', mudo, 20, 150)) as { codigos: string[]; vivosNaoEncerrando: number[]; pids: number[] };
      // Sem esperar: vinte cliques em 1 s, com o limite padrão, juntam-se na mesma verificação.
      const emRajada = (await ponte.chamar('rajada', mudo, 20, 50)) as { codigos: string[]; maiorNaoEncerrando: number; pids: number[] };
      const fim = (await ponte.chamar('estado')) as EstadoDaSonda;
      return { seguidos, emRajada, fim };
    });
    expect(r.seguidos.codigos).toEqual(Array(20).fill('TEMPO_ESGOTADO'));
    expect(Math.max(...r.seguidos.vivosNaoEncerrando)).toBeLessThanOrEqual(1);
    expect(r.emRajada.codigos).toEqual(Array(20).fill('TEMPO_ESGOTADO'));
    expect(r.emRajada.maiorNaoEncerrando).toBeLessThanOrEqual(1);
    expect(r.emRajada.pids).toHaveLength(1);
    expect(r.fim.processos.filter((p) => !p.encerrando)).toEqual([]);
    // Todos os descartados saem do sistema.
    expect(await todosMorrem([...r.seguidos.pids, ...r.emRajada.pids], 15_000)).toEqual([]);
  }, 180_000);

  it('dois pedidos do mesmo caminho pendente geram uma mensagem só à sonda', async () => {
    const [mudo] = MUDOS as [string];
    const r = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar', { mudas: MUDOS });
      await ponte.chamar('verificar', local);
      const antes = (await ponte.chamar('estado')) as EstadoDaSonda;
      const dois = (await ponte.chamar('verificarJuntos', [mudo, mudo])) as Medido[];
      const depois = (await ponte.chamar('estado')) as EstadoDaSonda;
      return { antes, dois, depois };
    });
    expect(r.depois.mensagensEnviadas - r.antes.mensagensEnviadas).toBe(1);
    expect(r.dois.map((d) => d.resultado)).toEqual([
      { estado: 'indisponivel', codigo: 'TEMPO_ESGOTADO' },
      { estado: 'indisponivel', codigo: 'TEMPO_ESGOTADO' },
    ]);
  }, 180_000);

  it('não sobe sem pedido, e com relógio falso, 30 s ociosa encerra o processo', async () => {
    const r = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar', { relogioFalso: true });
      const semPedido = (await ponte.chamar('estado')) as EstadoDaSonda;
      const verificacao = (await ponte.chamar('verificar', local)) as Medido;
      const aposVerificar = (await ponte.chamar('estado')) as EstadoDaSonda;
      await ponte.chamar('avancar', 29_999);
      const quase = (await ponte.chamar('estado')) as EstadoDaSonda;
      await ponte.chamar('avancar', 1);
      const ociosa = (await ponte.chamar('estado')) as EstadoDaSonda;
      return { semPedido, verificacao, aposVerificar, quase, ociosa };
    });
    expect(r.semPedido.processos).toEqual([]);
    expect(r.verificacao.resultado.estado).toBe('disponivel');
    expect(r.aposVerificar.processos).toHaveLength(1);
    expect(r.quase.processos.filter((p) => !p.encerrando)).toHaveLength(1);
    expect(r.ociosa.processos.filter((p) => !p.encerrando)).toEqual([]);
    expect(await todosMorrem(r.aposVerificar.processos.map((p) => p.pid), 10_000)).toEqual([]);
  }, 180_000);

  it('o before-quit encerra a sonda', async () => {
    const r = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar');
      await ponte.chamar('verificar', local);
      const antes = (await ponte.chamar('estado')) as EstadoDaSonda;
      await ponte.chamar('simularBeforeQuit');
      const depois = (await ponte.chamar('estado')) as EstadoDaSonda;
      return { antes, depois };
    });
    expect(r.antes.processos).toHaveLength(1);
    expect(r.depois.processos.filter((p) => !p.encerrando)).toEqual([]);
    expect(await todosMorrem(r.antes.processos.map((p) => p.pid), 10_000)).toEqual([]);
  }, 180_000);

  it('mensagem com campo desconhecido é recusada pela sonda e pelo principal', async () => {
    const r = await comElectron(CENARIO, async (ponte) => {
      const comCampoAMais = (await ponte.chamar('mensagemCrua', { tipo: 'verificar', id: 'a1', caminho: local, extra: 1 })) as { tipo: string }[];
      const valida = (await ponte.chamar('mensagemCrua', { tipo: 'verificar', id: 'a2', caminho: local })) as { tipo: string }[];
      const respostaBoa = { tipo: 'resultado', id: 'a2', resultado: { estado: 'indisponivel', codigo: 'NAO_ENCONTRADO' } };
      const aceitaBoa = await ponte.chamar('respostaAceita', respostaBoa);
      const aceitaComCampo = await ponte.chamar('respostaAceita', { ...respostaBoa, extra: 1 });
      const aceitaResultadoComCampo = await ponte.chamar('respostaAceita', { ...respostaBoa, resultado: { ...respostaBoa.resultado, extra: 1 } });
      return { comCampoAMais, valida, aceitaBoa, aceitaComCampo, aceitaResultadoComCampo };
    });
    expect(r.comCampoAMais.map((m) => m.tipo)).toEqual(['recusada']);
    expect(r.valida.map((m) => m.tipo)).toEqual(['resultado']);
    expect(r.aceitaBoa).toBe(true);
    expect(r.aceitaComCampo).toBe(false);
    expect(r.aceitaResultadoComCampo).toBe(false);
  }, 180_000);

  it('a sonda sobe com o PATH do principal e UV_THREADPOOL_SIZE=16', async () => {
    const r = (await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar');
      return ponte.chamar('ambiente');
    })) as { sonda: { path: string; threadpool: string }; principal: string };
    expect(r.principal.length).toBeGreaterThan(0);
    expect(r.sonda.path).toBe(r.principal);
    expect(r.sonda.threadpool).toBe('16');
  }, 180_000);
});
