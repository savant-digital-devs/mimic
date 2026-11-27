import { rmSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { claudeNumaAba, confiar, dormir, esperarAbasVivas, esperarGuardado, retomadasDe, shellsDosTerminais } from '../../apoio/continuar';
import { descendentes, fotografar } from '../../apoio/processos';
import { criarProjeto } from '../../apoio/projeto-de-teste';
import { abrirPelaInterface, esperarPronto, icones, idDoProjeto } from '../../apoio/projetos-na-interface';
import { chamadasDoClaude } from '../../apoio/terminais-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';

// Fatia 20 (F-19, R-19.6, D-309): num projeto confiável, a aba com sessão do Claude volta com o shell já retomando a sessão
// (`claude --resume <uuid>` nos argumentos, sem o Mimic digitar nada). Na partida só o projeto ativo retoma; o outro, quando
// é ativado pela primeira vez. O Claude é o substituto, na pasta pessoal temporária.

test('CA-19.2 @terminal: a sessão do projeto ativo retoma uma vez, naquela aba; a do outro projeto só ao ser ativado', async () => {
  test.setTimeout(180_000);
  const pastaDados = pastaTemporaria('mimic-ca192-');
  const projetos = [await criarProjeto('basico'), await criarProjeto('basico')];
  const primeiro = await abrirMimic({ pastaDados });
  let reaberto: Awaited<ReturnType<typeof abrirMimic>> | undefined;
  try {
    const { janela } = primeiro;
    for (const projeto of projetos) await abrirPelaInterface(primeiro, projeto.pasta);
    const a = await idDoProjeto(janela, projetos[0]!.pasta);
    const b = await idDoProjeto(janela, projetos[1]!.pasta);
    await confiar(janela, a);
    await confiar(janela, b);

    // B (o último aberto, ativo agora) com o Claude numa aba; depois A ativo, com o Claude numa aba.
    await expect(icones(janela).nth(1)).toHaveAttribute('aria-current', 'true');
    const emB = await claudeNumaAba(primeiro);
    await icones(janela).nth(0).click();
    await expect(icones(janela).nth(0)).toHaveAttribute('aria-current', 'true');
    const emA = await claudeNumaAba(primeiro);
    expect(emA.sessao).not.toBe(emB.sessao);
    await esperarGuardado(pastaDados, a, { abas: [{ numero: 1, sessaoClaude: emA.sessao }] });
    await esperarGuardado(pastaDados, b, { abas: [{ numero: 1, sessaoClaude: emB.sessao }] });
    await primeiro.matar();
    const chamadasAntes = chamadasDoClaude(primeiro.pastaPessoal).length;

    reaberto = await abrirMimic({ pastaDados, pastaPessoal: primeiro.pastaPessoal });
    const tela = reaberto.janela;
    await esperarPronto(tela);
    const [abaDeA] = await esperarAbasVivas(tela, a, 1);
    await esperarAbasVivas(tela, b, 1);
    // Todas as abas prontas mais 3 s: exatamente uma chamada nova, a que retoma a sessão de A.
    await expect.poll(() => retomadasDe(primeiro.pastaPessoal, emA.sessao).length, { timeout: 30_000 }).toBe(1);
    await dormir(3000);
    const novas = chamadasDoClaude(primeiro.pastaPessoal).slice(chamadasAntes);
    expect(novas.map((c) => c.args)).toEqual([['--resume', emA.sessao]]);
    // A chamada veio do shell daquela aba (o substituto é descendente dele).
    const shell = (await shellsDosTerminais(reaberto)).get(abaDeA!.id);
    expect(shell).toBeDefined();
    expect(descendentes(fotografar(), shell!).map((p) => p.pid)).toContain(novas[0]!.pid);

    // B só retoma quando é ativado pela primeira vez, e uma vez.
    expect(retomadasDe(primeiro.pastaPessoal, emB.sessao)).toEqual([]);
    await icones(tela).nth(1).click();
    await expect(icones(tela).nth(1)).toHaveAttribute('aria-current', 'true');
    await expect.poll(() => retomadasDe(primeiro.pastaPessoal, emB.sessao).length, { timeout: 30_000 }).toBe(1);
    await icones(tela).nth(0).click();
    await icones(tela).nth(1).click();
    await expect(icones(tela).nth(1)).toHaveAttribute('aria-current', 'true');
    await dormir(3000);
    expect(retomadasDe(primeiro.pastaPessoal, emB.sessao)).toHaveLength(1);
    expect(retomadasDe(primeiro.pastaPessoal, emA.sessao)).toHaveLength(1);
  } finally {
    await reaberto?.fechar();
    await primeiro.fechar();
    rmSync(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    for (const projeto of projetos) await projeto.limpar();
  }
});
