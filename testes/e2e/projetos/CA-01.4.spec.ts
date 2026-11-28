import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { abrirMimic, type MimicAberto } from '../../apoio/abrir-mimic';
import { esperarAbasVivas, shellsDosTerminais } from '../../apoio/continuar';
import { aindaExistem, fotografar, type ProcessoConferido } from '../../apoio/processos';
import { criarProjeto, type ProjetoDeTeste } from '../../apoio/projeto-de-teste';
import { abrirPelaInterface, ativarProjetoPeloSeletor, idDoProjeto, projetosDaBarra, type ProjetoDaBarra } from '../../apoio/projetos-na-interface';
import { criarTerminal, esperarPonte } from '../../apoio/terminais-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';

// Plano 03, tarefa 14 (R-01.7, D-007; auditoria I12): três projetos abertos pela interface, o segundo ativo e um terminal
// vivo; o Mimic fecha e abre de novo na mesma pasta de dados. As duas cláusulas do CA-01.4 conferem o mesmo cenário, montado
// uma vez (os testes rodam em série). Reescrito pela fatia 20 (F-19, "Alterações em regras vigentes"): as abas do editor não
// voltam; as de terminal voltam com um shell novo (PID diferente).

test.describe.configure({ mode: 'serial' });

interface Cenario {
  pastaDados: string;
  projetos: ProjetoDeTeste[];
  idDoSegundo: string;
  barraAntes: ProjetoDaBarra[];
  shell: ProcessoConferido;
  gravado: { projetoAtivoId: string | null; projetos: Array<{ id: string; nomeExibicao: string; cor: string; aberto: boolean; pastas: Array<{ caminho: string }> }> };
  reaberto: MimicAberto;
}

let cenario: Cenario | undefined;

test.beforeAll(async () => {
  test.setTimeout(180_000);
  const pastaDados = pastaTemporaria('mimic-ca014-');
  const projetos = [await criarProjeto('basico'), await criarProjeto('basico'), await criarProjeto('basico')];
  const primeiro = await abrirMimic({ pastaDados });
  let shell: ProcessoConferido;
  let idDoSegundo: string;
  let barraAntes: ProjetoDaBarra[];
  try {
    const { janela } = primeiro;
    // F-17: os três no mesmo workspace (o primeiro o cria, os outros entram por "Adicionar a"); o segundo ativado pelo seletor.
    for (const projeto of projetos) await abrirPelaInterface(primeiro, projeto.pasta);
    const nomeDoSegundo = (await projetosDaBarra(janela))[1]!.nome;
    await ativarProjetoPeloSeletor(janela, nomeDoSegundo);
    idDoSegundo = await idDoProjeto(janela, projetos[1]!.pasta);
    await expect.poll(async () => (await projetosDaBarra(janela)).map((p) => p.estado)).toEqual(['disponivel', 'disponivel', 'disponivel']);
    barraAntes = await projetosDaBarra(janela);

    // Um terminal de verdade pela ponte de teste, com uma marca única na linha de comando para achar o shell pelo PID.
    await esperarPonte(janela);
    const marca = `mimic-ca014-${process.pid}-${Date.now()}`;
    const terminalId = await criarTerminal(janela, ['-NoLogo', '-NoProfile', '-NoExit', '-Command', `$marca = '${marca}'`]);
    await expect.poll(async () => {
      // O terminal da ponte de teste é do projeto ativo (o segundo): as abas são listadas por projeto (fatia 05).
      const lista = await janela.evaluate((projetoId) => window.mimic.terminais.listar({ projetoId }), idDoSegundo);
      return lista.ok ? lista.valor.map((t) => t.id) : [];
    }).toContain(terminalId);
    let achado: ProcessoConferido | undefined;
    await expect
      .poll(() => {
        const processo = fotografar().find((p) => p.linha.includes(marca));
        achado = processo ? { pid: processo.pid, criado: processo.criado } : undefined;
        return achado !== undefined;
      }, { timeout: 20_000 })
      .toBe(true);
    shell = achado!;
  } finally {
    await primeiro.fechar();
  }

  const gravado = JSON.parse(readFileSync(join(pastaDados, 'dados', 'projetos.json'), 'utf8')) as Cenario['gravado'];
  const reaberto = await abrirMimic({ pastaDados });
  cenario = { pastaDados, projetos, idDoSegundo, barraAntes, shell, gravado, reaberto };
});

test.afterAll(async () => {
  if (!cenario) return;
  await cenario.reaberto.fechar();
  rmSync(cenario.pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  for (const projeto of cenario.projetos) await projeto.limpar();
});

test('CA-01.4: fechar e reabrir o Mimic devolve os três projetos na mesma ordem, cores e nomes, com o segundo ativo', async () => {
  test.setTimeout(180_000);
  const { reaberto, barraAntes, gravado, idDoSegundo, projetos } = cenario!;
  const { janela } = reaberto;

  // projetos.json: a ordem da barra, o ativo e as cores (R-01.7).
  expect(gravado.projetoAtivoId).toBe(idDoSegundo);
  expect(gravado.projetos.filter((p) => p.aberto).map((p) => p.pastas[0]?.caminho)).toEqual(projetos.map((p) => p.pasta));
  expect(gravado.projetos.filter((p) => p.aberto).map((p) => p.cor)).toEqual(['c1', 'c2', 'c3']);
  expect(gravado.projetos.filter((p) => p.aberto).map((p) => p.nomeExibicao)).toEqual(barraAntes.map((p) => p.nome));

  // O seletor reaberto é o de antes: ordem, nomes, cores, o segundo ativo e todos disponíveis.
  expect(barraAntes.map((p) => p.ativo)).toEqual([false, true, false]);
  await expect.poll(() => projetosDaBarra(janela)).toEqual(barraAntes);
  const visao = await janela.evaluate(() => window.mimic.projetos.listar({}));
  expect(visao.ok && visao.valor.ativoId).toBe(idDoSegundo);
  expect(reaberto.violacoesDePolitica()).toEqual([]);
});

test('CA-01.4: ao reabrir, a aba de terminal volta com um shell novo (PID diferente) e o shell anterior não existe mais', async () => {
  test.setTimeout(180_000);
  const { reaberto, shell, idDoSegundo } = cenario!;
  const { janela } = reaberto;
  // F-19 (Alterações em regras vigentes): as abas de terminal voltam, cada uma com um shell novo. A aba do segundo projeto
  // está de pé na lista do principal.
  const [aba] = await esperarAbasVivas(janela, idDoSegundo, 1);
  // O shell do Mimic anterior (PID com a data de criação, o Windows reaproveita PIDs) não existe mais, e o da aba é outro.
  await expect.poll(() => aindaExistem([shell]), { timeout: 10_000 }).toEqual([]);
  const novo = (await shellsDosTerminais(reaberto)).get(aba!.id);
  expect(novo).toBeDefined();
  expect(novo).not.toEqual(shell);
});
