// A conta do `gh` do perfil nos terminais (F-17, R-17.12): o Supervisor de verdade, num Electron de verdade, com o leitor de
// perfis lendo o `perfis.conf` de uma pasta pessoal temporária e o substituto do `gh` à frente do PATH dos terminais. O ambiente
// do Mimic traz `GH_TOKEN`, `GITHUB_TOKEN`, `GH_ENTERPRISE_TOKEN`, `GH_HOST` e um `GH_CONFIG_DIR` (o do perfil recusado): nenhum
// chega ao terminal. Nenhum teste usa a pasta pessoal real, o `gh` real nem o Claude real.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comElectron, copiarProgramas, type Ponte } from '../../apoio/electron-arnes';
import { criarPastaPessoal, pastaDoGh, type PastaPessoal } from '../../apoio/pasta-pessoal';
import { pastaTemporaria } from '../../apoio/temporaria';

const CENARIO = 'testes/apoio/cenario-conta-do-gh.ts';
const PRAZO_MS = 60_000;
const area = pastaTemporaria('mimic-conta-do-gh-');
const PROGRAMAS = copiarProgramas(area);
const pastaDeDados = join(area, 'dados');
mkdirSync(pastaDeDados);

let pessoal: PastaPessoal;
let ponte: Ponte;
let liberar: () => void = () => undefined;
let aberto: Promise<unknown> = Promise.resolve();

const PERFIS = [
  '[perfil "a"]',
  'email = a@exemplo.com',
  'ghuser = ana',
  'ghdir = ~/.config/gh-a',
  '[perfil "b"]',
  'email = b@exemplo.com',
  'ghuser = bia',
  'ghdir = ~/.config/gh-b',
  // Dentro de um projeto aberto (R-17.12, CA-17.7): recusado.
  '[perfil "recusado"]',
  'email = r@exemplo.com',
  'ghuser = intrusa',
  'ghdir = ~/projetos/p-rec/gh',
  '',
].join('\n');

const pastaDoProjeto = (id: string): string => join(pessoal.raiz, 'projetos', id);
const recusada = (): string => join(pastaDoProjeto('p-rec'), 'gh');
const vazia = (): string => join(pastaDeDados, 'gh-vazio');

beforeAll(async () => {
  pessoal = await criarPastaPessoal({ perfis: PERFIS, contasGh: { a: { login: 'ana', logado: true }, b: { login: 'bia', logado: true } } });
  for (const id of ['p-a', 'p-b', 'p-rec']) mkdirSync(pastaDoProjeto(id), { recursive: true });
  // A pasta recusada existe e tem uma conta logada: se algum `gh` a usasse, diria "intrusa".
  mkdirSync(recusada());
  writeFileSync(join(recusada(), 'substituto.json'), `${JSON.stringify({ login: 'intrusa', logado: true })}\n`);
  await new Promise<void>((pronto, falhou) => {
    aberto = comElectron(
      CENARIO,
      async (p) => {
        ponte = p;
        await p.chamar('iniciar', {
          envPessoal: pessoal.env,
          pastaPessoal: pessoal.raiz,
          pastaDeDados,
          programas: PROGRAMAS,
          projetos: {
            'p-a': { pasta: pastaDoProjeto('p-a'), workspaceId: 'w-a' },
            'p-b': { pasta: pastaDoProjeto('p-b'), workspaceId: 'w-b' },
            'p-rec': { pasta: pastaDoProjeto('p-rec'), workspaceId: 'w-rec' },
          },
          workspaces: { 'w-a': 'a', 'w-b': 'b', 'w-rec': 'recusado' },
          herdado: { GH_TOKEN: 'gho_herdado_do_mimic', GITHUB_TOKEN: 'ghp_herdado_do_mimic', GH_ENTERPRISE_TOKEN: 'ghe_herdado', GH_HOST: 'empresa.exemplo', GH_CONFIG_DIR: recusada() },
        });
        pronto();
        await new Promise<void>((resolver) => (liberar = resolver));
      },
      { marcadores: [PROGRAMAS] },
    ).catch((erro: unknown) => falhou(erro as Error));
  });
}, 240_000);

afterAll(async () => {
  liberar();
  await aberto.catch(() => undefined);
  rmSync(area, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
  if (pessoal) rmSync(pessoal.raiz, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
}, 120_000);

/** O que o terminal tem de `GH_CONFIG_DIR` e das credenciais herdadas (o eco do comando não casa com o padrão). */
async function ambienteDoTerminal(id: string): Promise<{ pasta: string | null; credenciais: string | null }> {
  await ponte.chamar('limparSaida', id);
  await ponte.chamar('escrever', id, "Write-Output ('GHDIR' + '=[' + $env:GH_CONFIG_DIR + ']'); Write-Output ('CRED' + '=[' + $env:GH_TOKEN + $env:GITHUB_TOKEN + $env:GH_ENTERPRISE_TOKEN + $env:GH_HOST + ']')\r");
  const pasta = (await ponte.chamar('esperar', id, 'GHDIR=\\[([^\\]]*)\\]', PRAZO_MS)) as string | null;
  const credenciais = (await ponte.chamar('esperar', id, 'CRED=\\[([^\\]]*)\\]', PRAZO_MS)) as string | null;
  return { pasta, credenciais };
}

/** `gh auth status` no terminal: o login que o substituto diz, ou "sem-login". */
async function authStatus(id: string, marca: string): Promise<string | null> {
  await ponte.chamar('limparSaida', id);
  await ponte.chamar('escrever', id, `gh auth status; Write-Output ('FIM' + '-${marca}')\r`);
  await ponte.chamar('esperar', id, `FIM-${marca}`, PRAZO_MS);
  const login = (await ponte.chamar('esperar', id, 'account (\\w+) \\(keyring\\)', 1)) as string | null;
  if (login !== null) return login;
  return (await ponte.chamar('esperar', id, 'not logged into any GitHub hosts', 1)) === null ? null : 'sem-login';
}

type Chamada = { argv: string[]; GH_CONFIG_DIR: string | null };
const registro = (): Chamada[] => {
  const arquivo = join(pessoal.raiz, 'gh-registro.jsonl');
  if (!existsSync(arquivo)) return [];
  return readFileSync(arquivo, 'utf8')
    .split('\n')
    .filter((linha) => linha.trim() !== '')
    .map((linha) => JSON.parse(linha) as Chamada);
};
const chave = (caminho: string | null): string | null => (caminho === null ? null : caminho.replace(/[\\/]+$/, '').toLowerCase());

describe('CA-17.6', () => {
  it('o cenário leu os perfis: a e b com a pasta de cada um; o recusado não entra', async () => {
    const lidos = (await ponte.chamar('perfisLidos')) as { nome: string; pasta: string | null }[];
    expect(lidos).toEqual([
      { nome: 'a', pasta: pastaDoGh(pessoal.raiz, 'a') },
      { nome: 'b', pasta: pastaDoGh(pessoal.raiz, 'b') },
    ]);
  });

  it('CA-17.6 @terminal: dois workspaces de perfis diferentes, $env:GH_CONFIG_DIR de cada terminal, GH_TOKEN do Mimic ausente no terminal, nenhum auth switch no registro', async () => {
    const terminalA = (await ponte.chamar('criar', 'p-a')) as string;
    const terminalB = (await ponte.chamar('criar', 'p-b')) as string;
    const deA = await ambienteDoTerminal(terminalA);
    const deB = await ambienteDoTerminal(terminalB);
    expect(chave(deA.pasta)).toBe(chave(pastaDoGh(pessoal.raiz, 'a')));
    expect(chave(deB.pasta)).toBe(chave(pastaDoGh(pessoal.raiz, 'b')));
    expect(deA.credenciais, 'GH_TOKEN, GITHUB_TOKEN, GH_ENTERPRISE_TOKEN e GH_HOST do Mimic').toBe('');
    expect(deB.credenciais).toBe('');
    expect(await authStatus(terminalA, 'a')).toBe('ana');
    expect(await authStatus(terminalB, 'b')).toBe('bia');
    const chamadas = registro();
    expect(chamadas.length).toBeGreaterThanOrEqual(2);
    expect(chamadas.filter((c) => c.argv[0] === 'auth' && (c.argv[1] === 'switch' || c.argv[1] === 'token'))).toEqual([]);
    expect(chamadas.map((c) => chave(c.GH_CONFIG_DIR))).toEqual(expect.arrayContaining([chave(pastaDoGh(pessoal.raiz, 'a')), chave(pastaDoGh(pessoal.raiz, 'b'))]));
  }, 240_000);

  it('CA-17.27 @terminal: terminal de perfil inválido roda gh auth status e o substituto diz sem login', async () => {
    const terminal = (await ponte.chamar('criar', 'p-rec')) as string;
    const ambiente = await ambienteDoTerminal(terminal);
    expect(chave(ambiente.pasta)).toBe(chave(vazia()));
    expect(ambiente.credenciais).toBe('');
    expect(await authStatus(terminal, 'rec')).toBe('sem-login');
  }, 240_000);

  it('CA-17.7: nenhum gh roda com o ghdir recusado (registro do substituto)', () => {
    const chamadas = registro();
    expect(chamadas.length).toBeGreaterThanOrEqual(3);
    expect(chamadas.some((c) => chave(c.GH_CONFIG_DIR) === chave(vazia()))).toBe(true);
    expect(chamadas.filter((c) => chave(c.GH_CONFIG_DIR) === chave(recusada()))).toEqual([]);
    expect(chamadas.filter((c) => c.argv[0] === 'auth' && (c.argv[1] === 'switch' || c.argv[1] === 'token'))).toEqual([]);
  });

  it('Reiniciar pega o perfil novo @terminal: o terminal aberto fica com o perfil anterior até ser reiniciado', async () => {
    const terminal = (await ponte.chamar('criar', 'p-a')) as string;
    expect(chave((await ambienteDoTerminal(terminal)).pasta)).toBe(chave(pastaDoGh(pessoal.raiz, 'a')));
    expect(await ponte.chamar('terminaisComPerfilAnterior', 'p-a', 'a')).toEqual([]);
    await ponte.chamar('definirPerfil', 'w-a', 'b');
    // O terminal aberto mantém o ambiente antigo e é marcado como "perfil anterior" (os do teste anterior também são de p-a).
    expect(await ponte.chamar('terminaisComPerfilAnterior', 'p-a', 'b')).toEqual(expect.arrayContaining([terminal]));
    expect(chave((await ambienteDoTerminal(terminal)).pasta)).toBe(chave(pastaDoGh(pessoal.raiz, 'a')));
    await ponte.chamar('escrever', terminal, 'exit\r');
    expect(await ponte.chamar('esperarEncerrado', terminal, PRAZO_MS)).toBe(true);
    const novo = (await ponte.chamar('reiniciar', terminal)) as string;
    expect(chave((await ambienteDoTerminal(novo)).pasta)).toBe(chave(pastaDoGh(pessoal.raiz, 'b')));
    expect(await ponte.chamar('terminaisComPerfilAnterior', 'p-a', 'b')).not.toContain(novo);
    // "Nenhum": a variável não é definida no terminal novo (a pasta padrão do `gh`).
    await ponte.chamar('definirPerfil', 'w-a', null);
    await ponte.chamar('escrever', novo, 'exit\r');
    expect(await ponte.chamar('esperarEncerrado', novo, PRAZO_MS)).toBe(true);
    const semPerfil = (await ponte.chamar('reiniciar', novo)) as string;
    expect((await ambienteDoTerminal(semPerfil)).pasta).toBe('');
  }, 300_000);

  it('CA-17.27 @terminal: resolver a conta do perfil lança e o terminal falha ao iniciar, sem shell nenhum (nunca com a conta padrão do gh)', async () => {
    await ponte.chamar('contaLanca', 'p-b', true);
    try {
      // A folga deixa aparecer um shell que tivesse sido pedido mesmo assim (falha marcada depois do pedido).
      const r = (await ponte.chamar('abrirEsperando', 'p-b', 5_000)) as { estado: string | null; codigo: string | null; shell: boolean };
      expect(r).toEqual({ estado: 'falha', codigo: 'INESPERADO', shell: false });
    } finally {
      await ponte.chamar('contaLanca', 'p-b', false);
    }
  }, 120_000);
});
