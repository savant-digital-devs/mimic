import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { claudeNumaAba, confiar, dormir, esperarAbasVivas, esperarGuardado, guardadoNoDisco, retomadasDe, shellsDosTerminais } from '../../apoio/continuar';
import { descendentes, fotografar } from '../../apoio/processos';
import { criarProjeto } from '../../apoio/projeto-de-teste';
import { abrirPelaInterface, esperarPronto, idDoProjeto } from '../../apoio/projetos-na-interface';
import { chamadasDoClaude, criarTerminal, esperarPonte, PASTA_DO_CLAUDE_SUBSTITUTO } from '../../apoio/terminais-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';

// Fatia 20 (F-19, R-19.1, R-19.6, D-049): terminais.json adulterado em disco não faz nada rodar. Uma sessão "x; calc" vira nula
// (a aba volta como shell comum), o número repetido é renumerado, o projeto que não está em projetos.json é descartado (nem
// restaura nem retoma, e sai do arquivo na próxima gravação). Um claude.cmd canário na raiz do projeto confiável nunca é o
// chamado, nem com a raiz do projeto na frente do PATH dos terminais na reabertura: o que o barra é o filtro das pastas de
// projeto no PATH (resolverClaude), e a retomada usa o caminho absoluto do Claude resolvido fora delas.

/** Processos de apoio do console que podem aparecer sob o shell sem que nada tenha sido rodado. */
const DO_CONSOLE = new Set(['conhost.exe', 'openconsole.exe']);

test('CA-19.7: terminais.json com "x; calc", número repetido e projeto desconhecido: nada roda; claude.cmd canário na raiz não é chamado', async () => {
  test.setTimeout(180_000);
  const pastaDados = pastaTemporaria('mimic-ca197-');
  const projeto = await criarProjeto('basico');
  const canario = join(projeto.pasta, 'canario-chamado.txt');
  writeFileSync(join(projeto.pasta, 'claude.cmd'), '@echo off\r\necho %* > "%~dp0canario-chamado.txt"\r\n');
  const primeiro = await abrirMimic({ pastaDados });
  let reaberto: Awaited<ReturnType<typeof abrirMimic>> | undefined;
  try {
    await abrirPelaInterface(primeiro, projeto.pasta);
    const id = await idDoProjeto(primeiro.janela, projeto.pasta);
    await confiar(primeiro.janela, id);
    const claude = await claudeNumaAba(primeiro);
    await esperarGuardado(pastaDados, id, { abas: [{ numero: 1, sessaoClaude: claude.sessao }] });
    await primeiro.matar();
    expect(existsSync(canario)).toBe(false);

    // A adulteração: a aba com sessão válida, uma com o mesmo número e "x; calc" como sessão, e um projeto desconhecido com
    // uma sessão válida (que nunca pode retomar).
    const arquivo = join(pastaDados, 'dados', 'terminais.json');
    const disco = JSON.parse(readFileSync(arquivo, 'utf8')) as { projetos: Record<string, unknown> };
    const desconhecido = `projeto-desconhecido-${randomUUID()}`;
    const sessaoDoDesconhecido = randomUUID();
    disco.projetos[id] = {
      abaAtiva: 1,
      abas: [
        { numero: 1, sessaoClaude: claude.sessao, rodando: true },
        { numero: 1, sessaoClaude: 'x; calc', rodando: false },
      ],
    };
    disco.projetos[desconhecido] = { abaAtiva: 1, abas: [{ numero: 1, sessaoClaude: sessaoDoDesconhecido, rodando: true }] };
    writeFileSync(arquivo, JSON.stringify(disco));
    const chamadasAntes = chamadasDoClaude(primeiro.pastaPessoal).length;
    const inicio = Date.now();

    // A raiz do projeto (com o canário) à frente do PATH: sem o filtro das pastas de projeto, o canário seria o `claude` achado.
    reaberto = await abrirMimic({ pastaDados, pastaPessoal: primeiro.pastaPessoal, pathNaFrente: [projeto.pasta] });
    const tela = reaberto.janela;
    await esperarPronto(tela);
    const abas = await esperarAbasVivas(tela, id, 2);
    // O número repetido foi renumerado; nenhuma das duas tem faixa (a válida retomou, a "x; calc" é shell comum).
    expect(abas.map((a) => [a.numero, a.faixa])).toEqual([
      [1, null],
      [2, null],
    ]);

    // Todas as abas prontas mais 3 s: só a sessão válida foi retomada, uma vez; a do projeto desconhecido nunca. (Ele nem é
    // restaurado, por não estar em projetos.json: quem prova o descarte é a última gravação, abaixo, sem ele.)
    await expect.poll(() => retomadasDe(primeiro.pastaPessoal, claude.sessao).length, { timeout: 30_000 }).toBe(1);
    await dormir(3000);
    expect(chamadasDoClaude(primeiro.pastaPessoal).slice(chamadasAntes).map((c) => c.args)).toEqual([['--resume', claude.sessao]]);
    expect(retomadasDe(primeiro.pastaPessoal, sessaoDoDesconhecido)).toEqual([]);

    // O canário da raiz não foi chamado; o shell que retoma nomeia o substituto pelo caminho absoluto.
    expect(existsSync(canario)).toBe(false);
    const shells = await shellsDosTerminais(reaberto);
    const foto = fotografar();
    const shellQueRetoma = foto.find((p) => p.pid === shells.get(abas[0]!.id)?.pid);
    expect(shellQueRetoma?.linha.toLowerCase()).toContain(PASTA_DO_CLAUDE_SUBSTITUTO.toLowerCase());
    expect(shellQueRetoma?.linha.toLowerCase()).not.toContain(join(projeto.pasta, 'claude').toLowerCase());

    // A aba da "x; calc": nada rodou nela, e nenhuma calculadora subiu.
    const shellDaInjecao = shells.get(abas[1]!.id);
    expect(shellDaInjecao).toBeDefined();
    expect(descendentes(foto, shellDaInjecao!).filter((p) => !DO_CONSOLE.has(p.nome.toLowerCase())).map((p) => p.nome)).toEqual([]);
    expect(foto.filter((p) => /calc/i.test(p.nome) && p.criado >= inicio).map((p) => p.nome)).toEqual([]);

    // Na próxima gravação (uma aba nova), o projeto desconhecido sai do arquivo e os números seguem únicos.
    await esperarPonte(tela);
    await criarTerminal(tela, ['-NoLogo', '-NoProfile']);
    await expect
      .poll(
        () => {
          const guardado = guardadoNoDisco(pastaDados);
          return guardado ? { projetos: Object.keys(guardado.projetos), numeros: guardado.projetos[id]?.abas.map((a) => a.numero) } : null;
        },
        { timeout: 15_000 },
      )
      .toEqual({ projetos: [id], numeros: [1, 2, 3] });
  } finally {
    await reaberto?.fechar();
    await primeiro.fechar();
    rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    await projeto.limpar();
  }
});
