import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { claudeNumaAba, confiar, esperarAbasVivas, guardadoNoDisco, retomadasDe } from '../../apoio/continuar';
import { criarProjeto } from '../../apoio/projeto-de-teste';
import { abrirPelaInterface, esperarPronto, idDoProjeto } from '../../apoio/projetos-na-interface';
import { criarTerminal, esperarPonte, mostrar, PASTA_DOS_PROGRAMAS, texto } from '../../apoio/terminais-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';

// Fatia 20 (F-19, R-19.1, R-19.10): nada da saída, da linha de comando nem do título de uma aba vai a terminais.json ou ao log,
// e o uuid da sessão do Claude nunca vai ao log. Os canários da saída e do título são montados por concatenação no shell, para
// que o texto inteiro só exista na saída e no título (a linha de comando tem só as metades).

/** Todos os arquivos de terminais.json (o arquivo, o .bak e as cópias) e todos os do log, com o conteúdo. */
function arquivosVigiados(pastaDados: string): { nome: string; conteudo: string }[] {
  const lidos: { nome: string; conteudo: string }[] = [];
  const pastaDoArquivo = join(pastaDados, 'dados');
  if (existsSync(pastaDoArquivo)) {
    for (const nome of readdirSync(pastaDoArquivo).filter((n) => n.startsWith('terminais'))) lidos.push({ nome, conteudo: readFileSync(join(pastaDoArquivo, nome), 'utf8') });
  }
  const pastaDeLogs = join(pastaDados, 'logs');
  if (existsSync(pastaDeLogs)) for (const nome of readdirSync(pastaDeLogs)) lidos.push({ nome: `logs/${nome}`, conteudo: readFileSync(join(pastaDeLogs, nome), 'utf8') });
  return lidos;
}

test('CA-19.8: canários na saída, na linha de comando e no título fora de terminais.json e do log; uuid fora do log', async () => {
  test.setTimeout(180_000);
  const pastaDados = pastaTemporaria('mimic-ca198-');
  const projeto = await criarProjeto('basico');
  const marca = `${process.pid}${Date.now()}`;
  const canarios = { saida: `CANARIO-SAIDA-${marca}`, linha: `CANARIO-LINHA-${marca}`, titulo: `CANARIO-TITULO-${marca}` };
  const metade = (canario: string): [string, string] => [canario.slice(0, 8), canario.slice(8)];
  const [saida1, saida2] = metade(canarios.saida);
  const [titulo1, titulo2] = metade(canarios.titulo);
  const dorme = resolve(PASTA_DOS_PROGRAMAS, 'dorme.mjs').replaceAll("'", "''");
  const primeiro = await abrirMimic({ pastaDados });
  let reaberto: Awaited<ReturnType<typeof abrirMimic>> | undefined;
  try {
    await abrirPelaInterface(primeiro, projeto.pasta);
    const id = await idDoProjeto(primeiro.janela, projeto.pasta);
    await confiar(primeiro.janela, id);
    await esperarPonte(primeiro.janela);

    // Aba 1: título e saída com canário, e um programa rodando com o canário na linha de comando.
    const comCanarios = await criarTerminal(primeiro.janela, [
      '-NoLogo',
      '-NoProfile',
      '-NoExit',
      '-Command',
      `$Host.UI.RawUI.WindowTitle = '${titulo1}' + '${titulo2}'; Write-Output ('${saida1}' + '${saida2}'); & node '${dorme}' 600000 ${canarios.linha}`,
    ]);
    await mostrar(primeiro.janela, comCanarios);
    await expect.poll(() => texto(primeiro.janela, comCanarios), { timeout: 30_000 }).toContain(canarios.saida);
    // O título chegou ao Mimic (o pseudoterminal o manda como OSC 0, o xterm o entrega à aba): sem isto a cláusula do título
    // passaria até sem proteção nenhuma. O título só vive na interface (o nome da aba); o principal nunca o recebe.
    await expect
      .poll(() => primeiro.janela.locator(`[data-aba-id="${comCanarios}"]`).getAttribute('aria-label'), { timeout: 30_000 })
      .toContain(canarios.titulo);
    // Aba 2: o Claude (o substituto), com a sessão que vai ao arquivo e retoma na reabertura.
    const claude = await claudeNumaAba(primeiro);
    await expect
      .poll(() => guardadoNoDisco(pastaDados)?.projetos[id]?.abas.map((a) => [a.numero, a.rodando, a.sessaoClaude]), { timeout: 30_000 })
      .toEqual([
        [1, true, null],
        [2, true, claude.sessao],
      ]);
    await primeiro.matar();

    // A reabertura restaura e retoma (o log ganha as linhas da restauração); o fechamento congela (e registra o congelamento).
    reaberto = await abrirMimic({ pastaDados, pastaPessoal: primeiro.pastaPessoal });
    await esperarPronto(reaberto.janela);
    await esperarAbasVivas(reaberto.janela, id, 2);
    await expect.poll(() => retomadasDe(primeiro.pastaPessoal, claude.sessao).length, { timeout: 30_000 }).toBe(1);
    await reaberto.fechar();
    reaberto = undefined;

    const lidos = arquivosVigiados(pastaDados);
    // Sanidade: o arquivo e o log foram lidos, o arquivo tem a sessão e o log tem a restauração.
    expect(lidos.some((a) => a.nome === 'terminais.json' && a.conteudo.includes(claude.sessao))).toBe(true);
    expect(lidos.some((a) => a.nome.startsWith('logs/') && a.conteudo.includes('terminais.restaurados'))).toBe(true);
    for (const canario of Object.values(canarios)) expect(lidos.filter((a) => a.conteudo.includes(canario)).map((a) => a.nome)).toEqual([]);
    expect(lidos.filter((a) => a.nome.startsWith('logs/') && a.conteudo.includes(claude.sessao)).map((a) => a.nome)).toEqual([]);
  } finally {
    await reaberto?.fechar();
    await primeiro.fechar();
    rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    await projeto.limpar();
  }
});
