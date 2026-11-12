// Prova do encerramento de árvore (D-046): um servidor iniciado por npm -> cmd -> node, com neto e neto desanexado,
// rodando dentro de um terminal. Para cada um dos quatro caminhos de fim, em até 3 s nenhum PID da árvore (conferido
// por PID e data de criação) existe e a porta abre de novo; 5 repetições por caminho.
// O neto desanexado é limite declarado (R-05.10, D-046): é medido e registrado, mas não entra no critério.
//
// Mecanismos, nesta ordem (cada um tentado sozinho): (a) só fechar o pseudoterminal; (b) taskkill /T /F no shell;
// (c) vigia. MIMIC_MECANISMO=a|b|c força um mecanismo em todos os caminhos (para medir); sem a variável, vale o
// mecanismo adotado por caminho, abaixo.
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { comElectron, copiarProgramas, type Ponte } from '../../apoio/electron-arnes';
import { aindaExistem, descendentes, dormir, fotografar, matarConferidos, pidVivo, type ProcessoConferido } from '../../apoio/processos';

type Caminho = 'terminal' | 'mimic' | 'principal' | 'terminais';
type Mecanismo = 'a' | 'b' | 'c';

const CENARIO = 'testes/apoio/cenario-terminais.ts';
const PRAZO_MS = 3000;
const REPETICOES = 5;
const MECANISMOS = {
  a: { taskkill: false, vigia: false },
  b: { taskkill: true, vigia: false },
  // c = vigia ligado. O pseudoterminal é sempre fechado, então medir c é medir (a) com o vigia de reforço.
  c: { taskkill: false, vigia: true },
} as const;

/**
 * Mecanismo adotado por caminho: (a), só fechar o pseudoterminal, nos quatro. É o primeiro da ordem a, b, c que passou
 * 5 de 5 em cada caminho, e é o que este teste exige por padrão. O vigia (c) não é parte do critério: a configuração
 * entregue o liga como reforço (alcança filho do shell fora do console), e ele é provado à parte, em
 * supervisor.test.ts. MIMIC_MECANISMO=b|c mede os outros.
 */
const ADOTADO: Record<Caminho, Mecanismo> = { terminal: 'a', mimic: 'a', principal: 'a', terminais: 'a' };

const forcado = process.env.MIMIC_MECANISMO as Mecanismo | undefined;
const RELATORIO = resolve('saida', 'relatorios', 'arvore-medicoes.jsonl');

const area = mkdtempSync(join(tmpdir(), 'mimic-arvore-'));
const pastaProjeto = join(area, 'projeto árvore ação');
mkdirSync(pastaProjeto);
// Cópia própria dos programas: a linha de comando dos processos deste arquivo é só dele.
const PROGRAMAS = copiarProgramas(area);
const servidor = join(PROGRAMAS, 'servidor-com-neto.mjs');
writeFileSync(
  join(pastaProjeto, 'package.json'),
  JSON.stringify({ name: 'projeto-arvore', version: '1.0.0', private: true, scripts: { servidor: `node "${servidor}" info.json PORTA` } }, null, 2),
);
afterAll(() => rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }));

interface Medicao {
  caminho: Caminho;
  mecanismo: Mecanismo;
  repeticao: number;
  /** Tempo até todos os PIDs exigidos terem sumido e a porta abrir; `null` se passou do prazo. */
  ms: number | null;
  sobreviventes: number[];
  desanexado: 'vivo' | 'morto';
  exigidos: number;
}

async function portaLivre(): Promise<number> {
  return new Promise((resolver, rejeitar) => {
    const s = createServer();
    s.once('error', rejeitar);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address() as { port: number };
      s.close(() => resolver(port));
    });
  });
}

/** Tenta abrir a porta; se abre, ela estava livre. */
function portaAbre(porta: number): Promise<boolean> {
  return new Promise((resolver) => {
    const s = createServer();
    s.once('error', () => resolver(false));
    s.listen(porta, '127.0.0.1', () => s.close(() => resolver(true)));
  });
}

function criadoDe(pid: number, foto = fotografar()): number {
  const achado = foto.find((p) => p.pid === pid);
  if (!achado) throw new Error(`o processo ${pid} não existe`);
  return achado.criado;
}

/** O que o teste criou e precisa limpar se a repetição falhar no meio. */
interface Rastro {
  shell?: ProcessoConferido;
}

interface Preparo {
  terminalId: string;
  exigidos: ProcessoConferido[];
  desanexado: ProcessoConferido;
  porta: number;
  utilidade: ProcessoConferido;
  principal: ProcessoConferido;
}

/** Sobe o servidor dentro de um terminal e fotografa a árvore: tudo que existe sob o shell, menos o desanexado. */
async function prepararServidor(ponte: Ponte, porta: number, rastro: Rastro): Promise<Preparo> {
  const arquivo = join(pastaProjeto, 'info.json');
  rmSync(arquivo, { force: true });
  writeFileSync(
    join(pastaProjeto, 'package.json'),
    JSON.stringify({ name: 'projeto-arvore', version: '1.0.0', private: true, scripts: { servidor: `node "${servidor}" info.json ${porta}` } }, null, 2),
  );
  const criado = (await ponte.chamar('criar', { args: ['-NoProfile', '-NoLogo'] })) as { id: string; pid: number };
  // Guarda o shell com a data já agora: se a preparação falhar adiante, é por ele que se acha o que ficou vivo.
  rastro.shell = { pid: criado.pid, criado: criadoDe(criado.pid) };
  // npm.cmd: npm -> cmd -> node (o npm.ps1 pularia o primeiro cmd).
  await ponte.chamar('escrever', criado.id, 'npm.cmd run servidor\r');
  const limite = Date.now() + 90_000;
  while (!existsSync(arquivo)) {
    if (Date.now() > limite) throw new Error(`o servidor não subiu a tempo. Saída do terminal: ${(await ponte.chamar('saida', criado.id)) as string}`);
    await dormir(100);
  }
  await dormir(100);
  const info = JSON.parse(readFileSync(arquivo, 'utf8')) as { pid: number; neto: number; desanexado: number; porta: number };

  const foto = fotografar();
  const pids = (await ponte.chamar('pids')) as { principal: number; terminais: number };
  const shell = { pid: criado.pid, criado: criadoDe(criado.pid, foto) };
  const desanexado = { pid: info.desanexado, criado: criadoDe(info.desanexado, foto) };
  const arvore = descendentes(foto, shell);
  const nomes = arvore.map((p) => p.nome.toLowerCase());
  // Sanidade: a árvore tem mesmo a cadeia npm -> cmd -> node, o servidor e o neto.
  expect(arvore.map((p) => p.pid)).toEqual(expect.arrayContaining([info.pid, info.neto, info.desanexado]));
  expect(nomes.filter((n) => n === 'cmd.exe').length).toBeGreaterThanOrEqual(2);
  expect(nomes.filter((n) => n === 'node.exe').length).toBeGreaterThanOrEqual(3);

  const exigidos: ProcessoConferido[] = [shell, ...arvore.filter((p) => p.pid !== info.desanexado).map((p) => ({ pid: p.pid, criado: p.criado }))];
  return {
    terminalId: criado.id,
    exigidos,
    desanexado,
    porta: info.porta,
    utilidade: { pid: pids.terminais, criado: criadoDe(pids.terminais, foto) },
    principal: { pid: pids.principal, criado: criadoDe(pids.principal, foto) },
  };
}

/** Do instante `t0` até todos os PIDs exigidos terem sumido e a porta abrir, no máximo PRAZO_MS. */
async function medir(preparo: Preparo, t0: number): Promise<{ ms: number | null; sobreviventes: number[] }> {
  let vivos = preparo.exigidos.filter((p) => pidVivo(p.pid));
  while (performance.now() - t0 <= PRAZO_MS) {
    if (vivos.length === 0 && (await portaAbre(preparo.porta))) return { ms: Math.round(performance.now() - t0), sobreviventes: [] };
    await dormir(20);
    vivos = vivos.filter((p) => pidVivo(p.pid));
  }
  // PID vivo com outra data de criação é PID reaproveitado, não sobrevivente.
  const reais = aindaExistem(vivos);
  if (reais.length === 0 && (await portaAbre(preparo.porta))) return { ms: null, sobreviventes: [] };
  return { ms: null, sobreviventes: reais.map((p) => p.pid) };
}

/** Fecha as pontas soltas da repetição: mata (PID e data conferidos) o que sobrou, inclusive o desanexado. */
function limparSobras(preparo: Preparo | undefined, rastro: Rastro): void {
  const alvos: ProcessoConferido[] = preparo ? [...preparo.exigidos, preparo.desanexado] : [];
  if (rastro.shell) {
    // Mesmo sem preparo completo, o que está sob o shell é do teste.
    const foto = fotografar();
    const sob = descendentes(foto, rastro.shell).map((p) => ({ pid: p.pid, criado: p.criado }));
    alvos.push(rastro.shell, ...sob);
    // O servidor pode ter gravado o info.json sem a preparação ter chegado a lê-lo (nem o desanexado, que não é filho do shell
    // depois que o servidor morre): os PIDs de lá valem se nasceram depois do shell (PID e data conferidos).
    const arquivo = join(pastaProjeto, 'info.json');
    if (existsSync(arquivo)) {
      try {
        const info = JSON.parse(readFileSync(arquivo, 'utf8')) as { pid: number; neto: number; desanexado: number };
        for (const pid of [info.pid, info.neto, info.desanexado]) {
          const achado = foto.find((p) => p.pid === pid && p.criado >= (rastro.shell?.criado ?? 0));
          if (achado) alvos.push({ pid: achado.pid, criado: achado.criado });
        }
      } catch {
        // Arquivo pela metade: o que está sob o shell já foi coberto.
      }
    }
  }
  matarConferidos(alvos);
}

async function repeticao(ponte: Ponte, caminho: Caminho, mecanismo: Mecanismo, numero: number): Promise<Medicao> {
  const rastro: Rastro = {};
  let preparo: Preparo | undefined;
  try {
    preparo = await prepararServidor(ponte, await portaLivre(), rastro);
    // Conferência antes de começar a contar (a fotografia custa tempo).
    if (caminho === 'terminais') expect(aindaExistem([preparo.utilidade])).toHaveLength(1);
    const t0 = performance.now();
    if (caminho === 'terminal') void ponte.chamar('encerrar', preparo.terminalId).catch(() => undefined);
    else if (caminho === 'mimic') void ponte.chamar('fecharApp').catch(() => undefined);
    else if (caminho === 'principal') void ponte.matarPrincipal();
    else process.kill(preparo.utilidade.pid);
    const { ms, sobreviventes } = await medir(preparo, t0);
    // O desanexado é só observado, 5 s depois do gatilho (o vigia leva cerca de 1 s para varrer); não entra no critério.
    await dormir(Math.max(0, 5000 - (performance.now() - t0)));
    const desanexado = pidVivo(preparo.desanexado.pid) && aindaExistem([preparo.desanexado]).length === 1 ? 'vivo' : 'morto';
    const medicao: Medicao = { caminho, mecanismo, repeticao: numero, ms, sobreviventes, desanexado, exigidos: preparo.exigidos.length };
    mkdirSync(resolve('saida', 'relatorios'), { recursive: true });
    appendFileSync(RELATORIO, `${JSON.stringify(medicao)}
`);
    return medicao;
  } finally {
    limparSobras(preparo, rastro);
  }
}

/** Roda as 5 repetições de um caminho. O caminho "terminal" e o "terminais" reaproveitam o mesmo Electron; os outros reabrem. */
async function rodar(caminho: Caminho): Promise<Medicao[]> {
  const mecanismo = forcado ?? ADOTADO[caminho];
  const abrir = (fn: (ponte: Ponte) => Promise<Medicao[]>) => comElectron(CENARIO, async (ponte) => {
    await ponte.chamar('iniciar', { pastaProjeto, mecanismos: MECANISMOS[mecanismo] });
    return fn(ponte);
  }, { marcadores: [PROGRAMAS] });
  if (caminho === 'terminal' || caminho === 'terminais') {
    return abrir(async (ponte) => {
      const medicoes: Medicao[] = [];
      for (let i = 1; i <= REPETICOES; i++) medicoes.push(await repeticao(ponte, caminho, mecanismo, i));
      return medicoes;
    });
  }
  const medicoes: Medicao[] = [];
  for (let i = 1; i <= REPETICOES; i++) medicoes.push(...(await abrir((ponte) => repeticao(ponte, caminho, mecanismo, i).then((m) => [m]))));
  return medicoes;
}

function relatar(medicoes: Medicao[]): string {
  return medicoes.map((m) => `#${m.repeticao}: ${m.ms === null ? `estourou ${PRAZO_MS} ms, sobreviventes ${JSON.stringify(m.sobreviventes)}` : `${m.ms} ms`} (neto desanexado ${m.desanexado})`).join('\n');
}

describe(`encerramento de árvore (${REPETICOES} repetições por caminho, prazo ${PRAZO_MS} ms)`, () => {
  const casos: [Caminho, string][] = [
    ['terminal', 'fechar o terminal'],
    ['mimic', 'fechar o Mimic'],
    ['principal', 'principal encerrado à força'],
    ['terminais', 'processo de terminais encerrado à força'],
  ];
  for (const [caminho, titulo] of casos) {
    it(`${titulo}: nenhum PID da árvore existe e a porta abre de novo em até ${PRAZO_MS / 1000} s, ${REPETICOES} de ${REPETICOES}`, async () => {
      const medicoes = await rodar(caminho);
      console.info(`${caminho} (mecanismo ${forcado ?? ADOTADO[caminho]}):\n${relatar(medicoes)}`);
      const passaram = medicoes.filter((m) => m.ms !== null);
      expect(passaram.length, relatar(medicoes)).toBe(REPETICOES);
    }, 600_000);
  }
});

// O vigia é o único mecanismo que alcança um filho do shell que saiu do pseudoterminal (console próprio): o
// fechamento do ConPTY não o leva. É a prova de que o vigia age de verdade, já que nos quatro caminhos acima o
// fechamento do pseudoterminal sozinho já basta.
describe('vigia', () => {
  async function filhoForaDoPseudoterminal(mecanismo: Mecanismo): Promise<{ pid: number; morreuEmMs: number | null }> {
    return comElectron(CENARIO, async (ponte) => {
      await ponte.chamar('iniciar', { pastaProjeto, mecanismos: MECANISMOS[mecanismo] });
      const criado = (await ponte.chamar('criar', { args: ['-NoProfile', '-NoLogo'] })) as { id: string };
      const dorme = join(PROGRAMAS, 'dorme.mjs');
      await ponte.chamar('escrever', criado.id, `$f = Start-Process node -ArgumentList '"${dorme}"' -WindowStyle Hidden -PassThru; "FILHO=" + $f.Id + "="\r`);
      await ponte.chamar('esperarTexto', criado.id, '=\r\n', 30_000);
      const saida = (await ponte.chamar('saida', criado.id)) as string;
      const pid = Number(/FILHO=(\d+)=/.exec(saida)?.[1]);
      expect(pid).toBeGreaterThan(0);
      const foto = fotografar();
      const filho = { pid, criado: criadoDe(pid, foto) };
      const { terminais } = (await ponte.chamar('pids')) as { terminais: number };
      const utilidade = { pid: terminais, criado: criadoDe(terminais, foto) };
      expect(aindaExistem([utilidade], foto)).toHaveLength(1);
      const t0 = performance.now();
      process.kill(utilidade.pid);
      let morreuEmMs: number | null = null;
      while (performance.now() - t0 < PRAZO_MS) {
        if (!pidVivo(pid)) {
          morreuEmMs = Math.round(performance.now() - t0);
          break;
        }
        await dormir(20);
      }
      matarConferidos([filho]);
      return { pid, morreuEmMs };
    }, { marcadores: [PROGRAMAS] });
  }

  it('com o vigia, o filho do shell fora do pseudoterminal morre em até 3 s quando o processo de terminais é morto', async () => {
    const { morreuEmMs } = await filhoForaDoPseudoterminal('c');
    console.info(`vigia: filho fora do pseudoterminal morreu em ${morreuEmMs} ms`);
    expect(morreuEmMs).not.toBeNull();
  }, 300_000);

  it('controle, sem o vigia: o mesmo filho sobrevive (o teste distingue de verdade)', async () => {
    const { morreuEmMs } = await filhoForaDoPseudoterminal('a');
    expect(morreuEmMs).toBeNull();
  }, 300_000);
});
