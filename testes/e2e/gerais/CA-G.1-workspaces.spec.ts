import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { abrirMimic } from '../../apoio/abrir-mimic';
import { criarPastaPessoal, pastaDoGh } from '../../apoio/pasta-pessoal';
import { descendentes, fotografar, type ProcessoConferido } from '../../apoio/processos';
import { ativarProjetoPeloSeletor, botoesDeWorkspace, gravarWorkspaces, seletorDeProjetos } from '../../apoio/projetos-na-interface';
import { criarRepositorio } from '../../apoio/repositorios';
import { pastaTemporaria } from '../../apoio/temporaria';
import { ativosNoPrincipal } from '../../apoio/workspaces-na-interface';

// CA-G.1 alterado por F-17 ("Alterações em regras vigentes"; RG-1): além do painel de F-16, as exceções nomeadas de rede são
// todas pelo `gh` ou pelo git para github.com e api.github.com. Plano 18a, tarefa 17: com dois workspaces de perfis diferentes
// (cada um com a pasta do `gh` dele) e o substituto do `gh` (que nunca fala com a rede), usar a coluna, o seletor e a troca de
// workspace não faz nenhuma requisição fora do próprio aplicativo (o filtro da sessão conta zero barradas), e o monitor do
// sistema não vê conexão nem porta em escuta na árvore de processos do Mimic, fora a porta de depuração do Playwright. Todo `gh`
// que o Mimic chama é o substituto, com a pasta do `gh` de um perfil (ou a padrão, ou a pasta vazia do Mimic), nunca a conta
// global trocada nem o token pedido (R-17.12).

const PERFIS = [
  '[perfil "trabalho"]',
  '\tnome = Pessoa do Trabalho',
  '\temail = trabalho@exemplo.invalid',
  '\tghuser = conta-trabalho',
  '\tghdir = {TRABALHO}',
  '\towner = acme',
  '[perfil "pessoal"]',
  '\tnome = Pessoa',
  '\temail = pessoal@exemplo.invalid',
  '\tghuser = conta-pessoal',
  '\tghdir = {PESSOAL}',
  '\towner = outra',
  '',
].join('\n');

interface Conexao {
  pid: number;
  local: string;
  portaLocal: number;
  remoto: string;
  portaRemota: number;
  estado: string;
}

/** As conexões TCP (de qualquer estado, inclusive em escuta) dos processos dados, pelo Get-NetTCPConnection. */
function conexoesDos(pids: number[]): Conexao[] {
  if (pids.length === 0) return [];
  const comando = `@(Get-NetTCPConnection -ErrorAction SilentlyContinue | Where-Object { @(${pids.join(',')}) -contains $_.OwningProcess } | ForEach-Object { [pscustomobject]@{ pid = $_.OwningProcess; local = [string]$_.LocalAddress; portaLocal = $_.LocalPort; remoto = [string]$_.RemoteAddress; portaRemota = $_.RemotePort; estado = [string]$_.State } }) | ConvertTo-Json -Compress`;
  const saida = spawnSync('pwsh', ['-NoProfile', '-NonInteractive', '-Command', comando], { encoding: 'utf8' }).stdout.trim();
  if (saida === '' || saida === '[]') return [];
  const lidas = JSON.parse(saida) as Conexao | Conexao[];
  return Array.isArray(lidas) ? lidas : [lidas];
}

/** A raiz da árvore do Mimic (o principal) com a data de criação, para não seguir PID reaproveitado. */
function raizDoMimic(pid: number): ProcessoConferido {
  const processo = fotografar().find((p) => p.pid === pid);
  if (!processo) throw new Error(`o principal do Mimic (${pid}) não está na tabela de processos`);
  return { pid: processo.pid, criado: processo.criado };
}

/**
 * As conexões da árvore inteira do Mimic, fora as da porta de depuração do Playwright: uma porta em escuta da árvore, em
 * 127.0.0.1, conta como de depuração só se o próprio processo de teste (o do Playwright) tem conexão estabelecida com ela
 * (`--inspect=0` e `--remote-debugging-port=0`, com portas sorteadas). Qualquer outra conexão ou escuta entra na lista.
 */
function conexoesDaArvore(raiz: ProcessoConferido): string[] {
  const pids = [raiz.pid, ...descendentes(fotografar(), raiz).map((p) => p.pid)];
  const todas = conexoesDos([...pids, process.pid]);
  const doTeste = todas.filter((c) => c.pid === process.pid && c.estado === 'Established' && c.remoto === '127.0.0.1');
  const depuracao = new Set(
    todas.filter((c) => c.pid !== process.pid && c.estado === 'Listen' && c.local === '127.0.0.1' && doTeste.some((t) => t.portaRemota === c.portaLocal)).map((c) => c.portaLocal),
  );
  return todas
    .filter((c) => c.pid !== process.pid)
    .filter((c) => !(c.local === '127.0.0.1' && depuracao.has(c.portaLocal)))
    .map((c) => `${c.pid} ${c.estado} ${c.local}:${c.portaLocal} -> ${c.remoto}:${c.portaRemota}`);
}

interface ChamadaDoGh {
  argv: string[];
  GH_CONFIG_DIR: string | null;
}

function chamadasDoGh(arquivo: string): ChamadaDoGh[] {
  if (!existsSync(arquivo)) return [];
  return readFileSync(arquivo, 'utf8')
    .split('\n')
    .filter((linha) => linha.trim() !== '')
    .map((linha) => JSON.parse(linha) as ChamadaDoGh);
}

/**
 * As chamadas ao `gh` fora do nomeado: com outra pasta do `gh` que não as permitidas (nem a pasta vazia do Mimic, dentro da pasta
 * de dados), com troca de conta (`auth switch`), pedido de token (`auth token`) ou outro host que não github.com.
 */
function chamadasForaDoNomeado(chamadas: ChamadaDoGh[], permitidas: string[], pastaDados: string): string[] {
  const pastas = permitidas.map((p) => p.toLowerCase());
  const dados = pastaDados.toLowerCase();
  const erradas: string[] = [];
  for (const chamada of chamadas) {
    const linha = chamada.argv.join(' ');
    const pasta = chamada.GH_CONFIG_DIR?.toLowerCase() ?? null;
    if (pasta !== null && !pastas.includes(pasta) && !pasta.startsWith(dados)) erradas.push(`pasta ${chamada.GH_CONFIG_DIR}: ${linha}`);
    if (/^auth (token|switch)\b/.test(linha)) erradas.push(`conta: ${linha}`);
    const host = chamada.argv.find((_, i) => chamada.argv[i - 1] === '--hostname');
    if (host !== undefined && host !== 'github.com') erradas.push(`host ${host}: ${linha}`);
  }
  return erradas;
}

/** Usa a interface: troca de workspace pelos atalhos e pela coluna e de projeto pelo seletor. */
async function usar(janela: Page): Promise<void> {
  await janela.keyboard.press('Control+Digit2');
  await expect.poll(async () => (await ativosNoPrincipal(janela)).workspace).toBe('w2');
  await expect(seletorDeProjetos(janela)).toContainText('site');
  await botoesDeWorkspace(janela).nth(0).click();
  await expect.poll(async () => (await ativosNoPrincipal(janela)).workspace).toBe('w1');
  await ativarProjetoPeloSeletor(janela, 'loja');
  await expect.poll(async () => (await ativosNoPrincipal(janela)).projeto).toBe('p2');
  await ativarProjetoPeloSeletor(janela, 'api');
  await expect.poll(async () => (await ativosNoPrincipal(janela)).projeto).toBe('p1');
}

test('CA-G.1: com workspaces e o substituto do gh, só os destinos nomeados', async () => {
  test.setTimeout(180_000);
  const raizDosProjetos = pastaTemporaria('mimic-cag1-workspaces-');
  const pastaPessoal = await criarPastaPessoal({
    contasGh: { trabalho: { login: 'conta-trabalho', logado: true }, pessoal: { login: 'conta-pessoal', logado: true } },
  });
  // As pastas do `gh` dos perfis ficam na pasta pessoal temporária (R-17.12: dentro da pasta do usuário).
  const pastaDoTrabalho = pastaDoGh(pastaPessoal.raiz, 'trabalho');
  const pastaDoPessoal = pastaDoGh(pastaPessoal.raiz, 'pessoal');
  await writeFile(join(pastaPessoal.raiz, 'perfis.conf'), PERFIS.replace('{TRABALHO}', pastaDoTrabalho).replace('{PESSOAL}', pastaDoPessoal));

  const pastas = { api: join(raizDosProjetos, 'api'), loja: join(raizDosProjetos, 'loja'), site: join(raizDosProjetos, 'site') };
  await criarRepositorio(pastas.api, pastaPessoal.env, { origin: 'https://github.com/acme/api.git' });
  await criarRepositorio(pastas.loja, pastaPessoal.env, { origin: 'https://github.com/acme/loja.git' });
  await criarRepositorio(pastas.site, pastaPessoal.env, { origin: 'git@github.com:outra/site.git' });

  const pastaDados = pastaTemporaria('mimic-cag1-dados-');
  await gravarWorkspaces(
    pastaDados,
    [
      { id: 'p1', nomeExibicao: 'api', cor: 'c1', pasta: pastas.api, workspaceId: 'w1' },
      { id: 'p2', nomeExibicao: 'loja', cor: 'c2', pasta: pastas.loja, workspaceId: 'w1' },
      { id: 'p3', nomeExibicao: 'site', cor: 'c1', pasta: pastas.site, workspaceId: 'w2' },
    ],
    'p1',
    [
      { id: 'w1', nome: 'Trabalho', icone: 'pasta', cor: 'c3', tema: 'trabalho', perfil: 'trabalho' },
      { id: 'w2', nome: 'Casa', icone: 'pasta', cor: 'c5', tema: 'pessoal', perfil: 'pessoal' },
    ],
  );
  const mimic = await abrirMimic({ pastaDados, pastaPessoal });
  const { janela } = mimic;
  try {
    await expect(botoesDeWorkspace(janela)).toHaveCount(2);
    await expect(seletorDeProjetos(janela)).toContainText('api');
    // A raiz da árvore do Mimic (o processo que o Playwright abriu); a porta de depuração dele é a única exceção do monitor.
    const raiz = raizDoMimic(mimic.app.process().pid!);

    const vistas: string[] = [...conexoesDaArvore(raiz)];
    await usar(janela);
    vistas.push(...conexoesDaArvore(raiz));
    // Mais uma volta depois de a barra de status e as consultas do `gh` (contas, atualização) terem tido tempo de rodar.
    await janela.waitForTimeout(3_000);
    await usar(janela);
    vistas.push(...conexoesDaArvore(raiz));

    // (a) o filtro da sessão: nenhuma requisição fora do aplicativo; o monitor do sistema: nenhuma conexão nem porta em escuta.
    expect(mimic.requisicoesBarradas()).toEqual([]);
    expect(vistas).toEqual([]);

    // As contas do `gh` de cada perfil (a tela de contas, `github.contas`): o Mimic chama o `gh` com a pasta de cada perfil.
    const contas = await janela.evaluate(() => window.mimic.github.contas({}));
    expect(contas.ok).toBe(true);
    expect(mimic.requisicoesBarradas()).toEqual([]);

    // Todo `gh` foi o substituto (registrado), com a pasta de um perfil, a padrão ou a pasta vazia do Mimic; nunca troca de conta
    // nem pede token, nem fala com outro host. O registro não pode estar vazio: sem chamada nenhuma, nada aqui seria conferido.
    const chamadas = chamadasDoGh(pastaPessoal.env.MIMIC_TESTE_GH_REGISTRO!);
    expect(chamadas.length).toBeGreaterThan(0);
    // Pelo menos uma chamada com a pasta de cada perfil (os dois workspaces usados), cada uma com a do perfil certo.
    const comPasta = (pasta: string) => chamadas.filter((c) => c.GH_CONFIG_DIR?.toLowerCase() === pasta.toLowerCase());
    expect(comPasta(pastaDoTrabalho).length).toBeGreaterThan(0);
    expect(comPasta(pastaDoPessoal).length).toBeGreaterThan(0);
    const permitidas = [pastaDoTrabalho, pastaDoPessoal, pastaDoGh(pastaPessoal.raiz, 'padrao')];
    expect(chamadasForaDoNomeado(chamadas, permitidas, pastaDados)).toEqual([]);
    expect(mimic.violacoesDePolitica()).toEqual([]);
  } finally {
    await mimic.fechar();
    await rm(pastaDados, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    await rm(raizDosProjetos, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    await rm(pastaPessoal.raiz, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
});
