// "Mesma pasta" (R-01.3, D-107) com pastas reais e a sonda de verdade: caixa, `..`, junção e nome curto chegam à mesma chave
// e não criam projeto novo. A sonda é um utilityProcess, que só existe dentro do Electron (comElectron).
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { comElectron } from '../../apoio/electron-arnes';
import { caminhoCurto, criarJuncao } from '../../apoio/disco-windows';
import { pastaTemporaria } from '../../apoio/temporaria';
import type { Resultado } from '../../../src/compartilhado/erros';
import type { Aviso, VisaoDosProjetos } from '../../../src/compartilhado/projetos/visao';

const CENARIO = 'testes/apoio/cenario-servico.ts';
const area = pastaTemporaria('mimic-mesma-pasta-');
const proj = join(area, 'projeto-com-nome-longo');
const dados = join(area, 'dados-do-mimic');
mkdirSync(join(proj, 'Sub'), { recursive: true });
mkdirSync(dados);
const juncao = join(area, 'atalho-para-o-projeto');
criarJuncao(juncao, proj);
afterAll(() => rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }));

type Aberto = Resultado<{ projetoId: string } | null>;

describe('mesma pasta com a sonda de verdade', () => {
  it('a mesma pasta por caixa diferente, com .., por junção e pelo nome curto dá um projeto só e o mantém ativo', async () => {
    const curto = caminhoCurto(proj);
    // Montado por texto: com path.join o ".." seria normalizado antes de chegar ao serviço.
    const variantes = [proj.toUpperCase(), `${proj}\\Sub\\..`, juncao, curto];
    const r = await comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar', { chaveDaPastaDeDados: dados.toLowerCase() });
      const primeiro = (await ponte.chamar('abrir', proj)) as Aberto;
      const outros: Aberto[] = [];
      for (const caminho of variantes) outros.push((await ponte.chamar('abrir', caminho)) as Aberto);
      return { primeiro, outros, visao: (await ponte.chamar('visao')) as VisaoDosProjetos, avisos: (await ponte.chamar('avisosRecebidos')) as Omit<Aviso, 'id'>[] };
    });
    expect(r.primeiro).toEqual({ ok: true, valor: { projetoId: 'p1' } });
    expect(r.outros).toEqual(variantes.map(() => ({ ok: true, valor: { projetoId: 'p1' } })));
    expect(r.visao.projetos.map((p) => p.id)).toEqual(['p1']);
    expect(r.visao.ativoId).toBe('p1');
    expect(r.visao.projetos[0]).toMatchObject({ estado: 'disponivel', caminho: proj });
    expect(r.avisos).toEqual([]);
  }, 180_000);
});
