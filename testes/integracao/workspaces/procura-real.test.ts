import { mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { procurarNaPasta, procurarRepositorios, SISTEMA_DE_ARQUIVOS_DA_PROCURA, PRAZO_DA_PROCURA_MS, TETO_DA_PROCURA } from '../../../src/principal/workspaces/procura';
import { pastaTemporaria } from '../../apoio/temporaria';

// CA-17.3 (R-17.8) no disco real: 3.000 subpastas, uma junção cíclica (para a própria raiz) e uma junção para fora com
// repositórios atrás. A procura termina no prazo, não entra nas junções e o processo continua respondendo (o laço de eventos
// não fica preso: um temporizador de 10 ms segue disparando durante a procura). Tudo em pasta temporária sintética.

let base: string;
let raiz: string;
let fora: string;

beforeAll(() => {
  base = pastaTemporaria('mimic-procura-real-');
  raiz = join(base, 'raiz');
  fora = join(base, 'fora');
  mkdirSync(raiz);
  // Repositórios atrás da junção para fora: não podem aparecer.
  for (const nome of ['secreto1', 'secreto2']) mkdirSync(join(fora, nome, '.git'), { recursive: true });
  // As junções vêm primeiro na ordem alfabética, para a procura cruzar com elas antes do teto.
  symlinkSync(raiz, join(raiz, '0-ciclo'), 'junction');
  symlinkSync(fora, join(raiz, '0-para-fora'), 'junction');
  // Dois repositórios de verdade e um worktree (`.git` arquivo) logo no começo.
  mkdirSync(join(raiz, '1-api', '.git'), { recursive: true });
  mkdirSync(join(raiz, '1-grupo', 'web', '.git'), { recursive: true });
  mkdirSync(join(raiz, '1-worktree'));
  writeFileSync(join(raiz, '1-worktree', '.git'), 'gitdir: C:/x/.git/worktrees/w');
  for (let i = 0; i < 3_000; i += 1) mkdirSync(join(raiz, `p${String(i).padStart(4, '0')}`));
}, 120_000);

afterAll(() => rmSync(base, { recursive: true, force: true }));

describe('CA-17.3', () => {
  it('CA-17.3 @tempo: fs real com 3.000 pastas e junções reais termina em até 3 s e o processo principal responde a outro canal durante a procura', async () => {
    let disparos = 0;
    let maiorAtraso = 0;
    let anterior = Date.now();
    const relogio = setInterval(() => {
      const agora = Date.now();
      maiorAtraso = Math.max(maiorAtraso, agora - anterior);
      anterior = agora;
      disparos += 1;
    }, 10);
    const andamento: number[] = [];
    const inicio = performance.now();
    let resultado;
    try {
      resultado = await procurarRepositorios(raiz, SISTEMA_DE_ARQUIVOS_DA_PROCURA, { teto: TETO_DA_PROCURA, prazoMs: PRAZO_DA_PROCURA_MS, sinal: new AbortController().signal, aoAvancar: (n) => andamento.push(n) });
    } finally {
      clearInterval(relogio);
    }
    const duracao = performance.now() - inicio;
    console.log(`procura real: ${Math.round(duracao)} ms, ${andamento.at(-1)} pastas, ${disparos} disparos do relógio, maior atraso ${maiorAtraso} ms`);

    expect(duracao).toBeLessThanOrEqual(3_000);
    // Passou do teto (2.000 pastas) ou do prazo: o aviso "A procura parou em <n> pastas".
    expect(resultado.parouNoTeto).toBe(true);
    expect(andamento.at(-1)).toBeLessThanOrEqual(TETO_DA_PROCURA);
    // Não entrou nas junções: nada de `fora`, nada repetido pelo ciclo; o worktree não conta. (A profundidade 2 vem depois da
    // 1 inteira, e as 3.000 pastas da profundidade 1 já passam do teto: `1-grupo\web` fica para o teste sem teto, abaixo.)
    expect(resultado.repositorios).toEqual([join(raiz, '1-api')]);
    // O processo respondeu durante a procura: o relógio de 10 ms disparou e nunca ficou preso por meio segundo.
    expect(disparos).toBeGreaterThan(0);
    expect(maiorAtraso).toBeLessThan(500);
  });

  it('CA-17.3: abaixo do teto, a profundidade 2 entra e as junções (cíclica e para fora) continuam fora', async () => {
    const r = await procurarRepositorios(raiz, SISTEMA_DE_ARQUIVOS_DA_PROCURA, { teto: 10_000, prazoMs: 30_000, sinal: new AbortController().signal, aoAvancar: () => undefined });
    expect(r).toEqual({ repositorios: [join(raiz, '1-api'), join(raiz, '1-grupo', 'web')], foraDeAnalise: 0, pulados: 0, parouNoTeto: false });
  });

  it('CA-17.2: entrada do manifesto atrás de uma junção real é pulada sem seguir a junção', async () => {
    const kaiser = join(base, 'kaiser');
    mkdirSync(join(kaiser, 'dev', 'ok', '.git'), { recursive: true });
    mkdirSync(join(kaiser, 'analise'));
    symlinkSync(fora, join(kaiser, 'dev', 'junta'), 'junction');
    const devs = ['dev/ok', 'dev/junta', 'dev/junta/secreto1'].map((dev) => ({ dev }));
    writeFileSync(join(kaiser, 'projetos.json'), JSON.stringify({ projetos: devs }));
    const r = await procurarNaPasta(kaiser, { teto: TETO_DA_PROCURA, prazoMs: PRAZO_DA_PROCURA_MS, sinal: new AbortController().signal, aoAvancar: () => undefined });
    expect(r).toEqual({ repositorios: [join(kaiser, 'dev', 'ok')], foraDeAnalise: 0, pulados: 2, parouNoTeto: false, manifestoInvalido: false });
  });

  it('CA-17.3 @tempo: Cancelar no meio da procura real para em seguida', async () => {
    const controle = new AbortController();
    const inicio = performance.now();
    const procura = procurarNaPasta(raiz, { teto: TETO_DA_PROCURA, prazoMs: PRAZO_DA_PROCURA_MS, sinal: controle.signal, aoAvancar: (n) => n === 100 && controle.abort() });
    await expect(procura).rejects.toThrow();
    expect(performance.now() - inicio).toBeLessThan(3_000);
  });
});
