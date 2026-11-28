import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { caminhoCurto, criarJuncao } from '../../apoio/disco-windows';
import { abrirPelaInterface, ativarProjetoPeloSeletor, idDoProjeto, projetosDaBarra } from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';

// Plano 03, tarefa 14 (R-01.3): a mesma pasta por outro caminho de texto, escolhida em "Abrir pasta…", ativa o projeto que
// já está aberto (sem passar por "Adicionar a"). O serviço tem o mesmo caso com a sonda de verdade (testes/integracao/projetos/mesma-pasta.test.ts); aqui é
// o caminho todo, pela tela.

test('CA-01.3: a mesma pasta por caixa diferente, com "..", por junção e pelo nome curto não cria projeto e X continua ativo', async () => {
  const area = pastaTemporaria('mimic-mesma-pasta-e2e-');
  const x = join(area, 'projeto-com-nome-longo');
  const y = join(area, 'outro');
  mkdirSync(join(x, 'Sub'), { recursive: true });
  mkdirSync(y);
  const juncao = join(area, 'atalho-para-o-projeto');
  criarJuncao(juncao, x);
  // Montado por texto: com path.join o ".." seria normalizado antes de chegar ao principal.
  const variantes = { caixa: x.toUpperCase(), ponto: `${x}\\Sub\\..`, juncao, curto: caminhoCurto(x) };
  const mimic = await abrirMimic();
  const { janela } = mimic;
  try {
    await abrirPelaInterface(mimic, x);
    await abrirPelaInterface(mimic, y);
    const idX = await idDoProjeto(janela, x);
    const barraAntes = await projetosDaBarra(janela);
    expect(barraAntes.map((p) => p.nome)).toEqual(['projeto-com-nome-longo', 'outro']);

    for (const [como, caminho] of Object.entries(variantes)) {
      // Y ativo antes de cada tentativa, para a tentativa provar que ativa X.
      await ativarProjetoPeloSeletor(janela, 'outro');
      expect((await projetosDaBarra(janela)).map((p) => p.ativo), como).toEqual([false, true]);

      await abrirPelaInterface(mimic, caminho);
      await expect.poll(async () => (await projetosDaBarra(janela)).map((p) => p.ativo), { message: como }).toEqual([true, false]);
      const visao = await janela.evaluate(() => window.mimic.projetos.listar({}));
      expect(visao.ok && visao.valor.ativoId, como).toBe(idX);
      expect(visao.ok && visao.valor.projetos.map((p) => p.caminho), como).toEqual([x, y]);
      expect((await projetosDaBarra(janela)).map((p) => p.nome), como).toEqual(['projeto-com-nome-longo', 'outro']);
      await expect(janela.getByRole('alert'), como).toHaveCount(0);
    }
  } finally {
    await mimic.fechar();
    rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
