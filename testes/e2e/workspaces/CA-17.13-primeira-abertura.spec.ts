import { createHash } from 'node:crypto';
import { readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { criarDadosDoMimic } from '../../apoio/dados-do-mimic';
import { criarPastaPessoal } from '../../apoio/pasta-pessoal';
import { botoesDeWorkspace } from '../../apoio/projetos-na-interface';
import { pastaTemporaria } from '../../apoio/temporaria';
import { visaoNoPrincipal } from '../../apoio/workspaces-na-interface';

// Plano 18a, tarefa 14 (F-17, R-17.19, CA-17.13, a primeira abertura com a interface): dados no formato 4 com 3 projetos abertos
// (o segundo ativo, com o tema Free) e as contas da D-281 de todos com o mesmo login. A primeira abertura mostra "Geral" com os 3
// na ordem, o mesmo ativo, o tema Free, o perfil cujo `ghuser` é aquele login e o aviso único; `projetos.v4.json` e
// `github-dos-projetos.json` ficam no disco (este sem mudar um byte). A migração pelo Armazem e a volta de versão são do teste
// de integração testes/integracao/dados/CA-17.13.test.ts.

const AVISO = 'Agora o Mimic agrupa projetos em workspaces. Seus projetos estão em Geral; use Abrir pasta… para montar um workspace ou Mover para… em cada projeto';
const PERFIS = ['[perfil "outro"]', '\tnome = Outra Pessoa', '\temail = outra@exemplo.invalid', '\tghuser = outra-conta', '[perfil "trabalho"]', '\tnome = Pessoa do Trabalho', '\temail = trabalho@exemplo.invalid', '\tghuser = conta-do-trabalho', ''].join('\n');
const hash = async (caminho: string) => createHash('sha256').update(await readFile(caminho)).digest('hex');

test('CA-17.13: primeira abertura com dados no formato 4 mostra Geral, o ativo, tema Free, o perfil e o aviso', async () => {
  const pastaDados = pastaTemporaria('mimic-formato-4-');
  const { pastas } = await criarDadosDoMimic('formato-4-com-tema', pastaDados);
  const contas = join(pastaDados, 'github-dos-projetos.json');
  await writeFile(contas, JSON.stringify({ projetos: { p1: 'conta-do-trabalho', p2: 'Conta-Do-Trabalho', p3: 'conta-do-trabalho' } }));
  const contasAntes = await hash(contas);
  const pastaPessoal = await criarPastaPessoal({ perfis: PERFIS });
  const mimic = await abrirMimic({ pastaDados, pastaPessoal });
  const { janela } = mimic;
  try {
    // "Geral" na coluna, com os 3 projetos na ordem e o mesmo ativo.
    await expect(botoesDeWorkspace(janela)).toHaveCount(1);
    await expect(botoesDeWorkspace(janela).first()).toHaveAccessibleName(/^Geral · 3 projetos/);
    const visao = await visaoNoPrincipal(janela);
    expect(visao.workspaces).toHaveLength(1);
    expect(visao.workspaces[0]).toMatchObject({ nome: 'Geral', icone: 'pasta', tema: 'free', perfil: 'trabalho' });
    expect(visao.workspaces[0]!.projetoIds).toEqual(['p1', 'p2', 'p3']);
    expect(visao.ativoId).toBe('p2');
    expect(visao.workspaceAtivoId).toBe(visao.workspaces[0]!.id);

    // O aviso único da migração.
    await expect(janela.getByText(AVISO)).toBeVisible();

    // O arquivo anterior copiado, e o da D-281 intacto no disco.
    await expect(stat(join(pastaDados, 'dados', 'projetos.v4.json'))).resolves.toBeTruthy();
    expect(await hash(contas)).toBe(contasAntes);
  } finally {
    await mimic.fechar();
    await rm(pastaPessoal.raiz, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    await rm(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    for (const pasta of pastas) await rm(pasta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
