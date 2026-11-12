import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { Armazem, discoReal, type DiscoDoArmazem, type OpcoesDoArmazem } from './armazem';

const Esquema = z.looseObject({
  versaoEsquema: z.number().int(),
  nome: z.string(),
  tamanho: z.number().int().min(1).max(100),
});
type Dados = z.infer<typeof Esquema>;
const PADRAO: Dados = { versaoEsquema: 1, nome: 'padrao', tamanho: 10 };

let pasta: string;
let arquivo: string;

beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), 'mimic-armazem-'));
  arquivo = join(pasta, 'dados.json');
});
afterEach(() => {
  vi.useRealTimers();
  rmSync(pasta, { recursive: true, force: true });
});

const sempreImediato = () => Promise.resolve();
function codigo(code: string): NodeJS.ErrnoException {
  return Object.assign(new Error(code), { code });
}

/** Disco real com defeitos injetados e contagem de chamadas. */
function discoComDefeitos(defeitos: Partial<{ ler: (c: string) => void; renomear: (de: string, para: string) => void }> = {}) {
  const chamadas = { ler: 0, renomear: 0 };
  const disco: DiscoDoArmazem = {
    ...discoReal,
    async ler(c) {
      chamadas.ler += 1;
      defeitos.ler?.(c);
      return discoReal.ler(c);
    },
    async renomear(de, para) {
      chamadas.renomear += 1;
      defeitos.renomear?.(de, para);
      return discoReal.renomear(de, para);
    },
  };
  return { disco, chamadas };
}

function criar(opcoes: OpcoesDoArmazem = {}, migracoes: Record<number, (a: unknown) => unknown> = {}, versao = 1) {
  return new Armazem<Dados>(arquivo, Esquema, PADRAO, versao, migracoes, { esperar: sempreImediato, ...opcoes });
}
const gravar = (conteudo: unknown, caminho = arquivo) => writeFileSync(caminho, typeof conteudo === 'string' ? conteudo : JSON.stringify(conteudo));
const lerJson = (caminho = arquivo) => JSON.parse(readFileSync(caminho, 'utf8')) as Record<string, unknown>;

describe('leitura', () => {
  it('arquivo ausente devolve o padrão, sem aviso e sem criar arquivo', async () => {
    const r = await criar().ler();
    expect(r).toEqual({ valor: PADRAO });
    expect(existsSync(arquivo)).toBe(false);
  });

  it('arquivo íntegro é lido, guarda a cópia .bak e preserva campo desconhecido', async () => {
    gravar({ versaoEsquema: 1, nome: 'a', tamanho: 5, futuro: { x: 1 } });
    const armazem = criar();
    const r = await armazem.ler();
    expect(r.aviso).toBeUndefined();
    expect(r.valor).toMatchObject({ nome: 'a', tamanho: 5 });
    expect(lerJson(`${arquivo}.bak`)).toMatchObject({ nome: 'a' });
    armazem.alterar((v) => ({ ...v, nome: 'b' }));
    await armazem.descarregar();
    expect(lerJson()).toEqual({ versaoEsquema: 1, nome: 'b', tamanho: 5, futuro: { x: 1 } });
  });

  it('campo desconhecido some do valor mas continua no arquivo (esquema que descarta o que não conhece)', async () => {
    const Estrito = z.object({ versaoEsquema: z.number().int(), nome: z.string() });
    gravar({ versaoEsquema: 1, nome: 'a', outro: 7 });
    const armazem = new Armazem(arquivo, Estrito, { versaoEsquema: 1, nome: 'p' }, 1, {}, { esperar: sempreImediato });
    await armazem.ler();
    armazem.alterar((v) => ({ ...v, nome: 'c' }));
    await armazem.descarregar();
    expect(lerJson()).toEqual({ versaoEsquema: 1, nome: 'c', outro: 7 });
  });

  it('arquivo gravado com marca de ordem de bytes (BOM) é lido normalmente', async () => {
    writeFileSync(arquivo, Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(JSON.stringify({ versaoEsquema: 1, nome: 'bom', tamanho: 5 }))]));
    const r = await criar().ler();
    expect(r.aviso).toBeUndefined();
    expect(r.valor.nome).toBe('bom');
  });

  it('0 byte com .bak íntegro recupera do .bak e regrava o arquivo', async () => {
    gravar('');
    gravar({ versaoEsquema: 1, nome: 'bak', tamanho: 7 }, `${arquivo}.bak`);
    const r = await criar().ler();
    expect(r.aviso).toBe('recuperado');
    expect(r.valor).toMatchObject({ nome: 'bak', tamanho: 7 });
    expect(lerJson()).toMatchObject({ nome: 'bak' });
  });

  it('arquivo truncado com .bak íntegro recupera do .bak', async () => {
    gravar('{"versaoEsquema":1,"nome":"x","tam');
    gravar({ versaoEsquema: 1, nome: 'bak', tamanho: 7 }, `${arquivo}.bak`);
    const r = await criar().ler();
    expect(r.aviso).toBe('recuperado');
    expect(r.valor.nome).toBe('bak');
  });

  it('inválido sem .bak devolve o padrão como "reiniciado" e guarda cópia .corrompido sem ":" no nome', async () => {
    gravar('isto nao e json');
    const r = await criar({ agora: () => new Date('2026-11-12T10:30:00.123Z') }).ler();
    expect(r).toEqual({ valor: PADRAO, aviso: 'reiniciado' });
    const copias = readdirSync(pasta).filter((n) => n.includes('corrompido'));
    expect(copias).toEqual(['dados.corrompido-2026-11-12T10-30-00-123Z.json']);
    expect(readFileSync(join(pasta, copias[0]!), 'utf8')).toBe('isto nao e json');
  });

  it('inválido com .bak também inválido é "reiniciado"', async () => {
    gravar('[]');
    gravar('lixo', `${arquivo}.bak`);
    expect((await criar().ler()).aviso).toBe('reiniciado');
  });

  it('guarda no máximo 5 cópias .corrompido, descartando as mais antigas', async () => {
    for (let i = 1; i <= 7; i += 1) {
      gravar(`lixo ${i}`);
      await criar({ agora: () => new Date(`2026-11-0${i}T00:00:00.000Z`) }).ler();
    }
    const copias = readdirSync(pasta)
      .filter((n) => n.includes('corrompido'))
      .sort();
    expect(copias).toHaveLength(5);
    expect(copias[0]).toContain('2026-11-03');
    expect(copias[4]).toContain('2026-11-07');
  });

  it('principal truncado e .bak íntegro mas preso (EBUSY nas 3 leituras): "ilegivel" e nenhum dos dois arquivos é tocado', async () => {
    const truncado = '{"versaoEsquema":1,"nome":"x","tam';
    const bak = JSON.stringify({ versaoEsquema: 1, nome: 'bom', tamanho: 7 });
    gravar(truncado);
    gravar(bak, `${arquivo}.bak`);
    const { disco, chamadas } = discoComDefeitos({
      ler: (c) => {
        if (c === `${arquivo}.bak`) throw codigo('EBUSY');
      },
    });
    const armazem = criar({ disco });
    const r = await armazem.ler();
    expect(r).toEqual({ valor: PADRAO, aviso: 'ilegivel' });
    expect(chamadas.ler).toBe(1 + 3);
    armazem.alterar((v) => ({ ...v, nome: 'novo' }));
    await armazem.descarregar();
    expect(readFileSync(arquivo, 'utf8')).toBe(truncado);
    expect(readFileSync(`${arquivo}.bak`, 'utf8')).toBe(bak);
    expect(readdirSync(pasta).filter((n) => n.includes('corrompido'))).toEqual([]);
  });

  it('cópia .corrompido que não foi gravada bloqueia a gravação: o original inválido não é sobrescrito', async () => {
    const lixo = 'isto nao e json';
    gravar(lixo);
    const { disco } = discoComDefeitos({
      renomear: (_de, para) => {
        if (para.includes('corrompido')) throw codigo('EBUSY');
      },
    });
    const armazem = criar({ disco });
    const r = await armazem.ler();
    expect(r.aviso).toBe('reiniciado');
    armazem.alterar((v) => ({ ...v, nome: 'novo' }));
    await armazem.descarregar();
    expect(readFileSync(arquivo, 'utf8')).toBe(lixo);
  });

  it.each(['EBUSY', 'EPERM'])('%s na leitura: tenta 3 vezes e devolve "ilegivel"; alterar não grava por cima', async (code) => {
    const original = JSON.stringify({ versaoEsquema: 1, nome: 'intacto', tamanho: 3 });
    gravar(original);
    const { disco, chamadas } = discoComDefeitos({
      ler: (c) => {
        if (c === arquivo) throw codigo(code);
      },
    });
    const armazem = criar({ disco });
    const r = await armazem.ler();
    expect(r).toEqual({ valor: PADRAO, aviso: 'ilegivel' });
    expect(chamadas.ler).toBe(3);
    armazem.alterar((v) => ({ ...v, nome: 'novo' }));
    await armazem.descarregar();
    expect(readFileSync(arquivo, 'utf8')).toBe(original);
  });

  it('EBUSY que passa na segunda tentativa lê normalmente', async () => {
    gravar({ versaoEsquema: 1, nome: 'a', tamanho: 5 });
    let n = 0;
    const { disco } = discoComDefeitos({
      ler: (c) => {
        if (c === arquivo && (n += 1) === 1) throw codigo('EBUSY');
      },
    });
    const r = await criar({ disco }).ler();
    expect(r.aviso).toBeUndefined();
    expect(r.valor.nome).toBe('a');
  });

  it('campo inválido volta ao padrão e os demais ficam', async () => {
    gravar({ versaoEsquema: 1, nome: 'fica', tamanho: 9999 });
    const r = await criar().ler();
    expect(r.valor).toMatchObject({ nome: 'fica', tamanho: 10 });
    expect(r.aviso).toBeUndefined();
    expect(lerJson()).toMatchObject({ nome: 'fica', tamanho: 10 });
  });

  it('versão mais nova: sem gravar, arquivo intacto byte a byte, mesmo depois de alterar e descarregar', async () => {
    const original = '{"versaoEsquema":3,"nome":"futuro","tamanho":1,"novo":[1,2]}';
    gravar(original);
    const armazem = criar();
    const r = await armazem.ler();
    expect(r).toEqual({ valor: PADRAO, aviso: 'versao-mais-nova' });
    armazem.alterar((v) => ({ ...v, nome: 'x' }));
    await armazem.descarregar();
    expect(readFileSync(arquivo, 'utf8')).toBe(original);
    expect(readdirSync(pasta).sort()).toEqual(['dados.json']);
  });
});

describe('gravação', () => {
  it('50 alterações em 100 ms resultam em uma gravação, depois de 500 ms', async () => {
    vi.useFakeTimers();
    const { disco, chamadas } = discoComDefeitos();
    const armazem = criar({ disco });
    await armazem.ler();
    for (let i = 0; i < 50; i += 1) {
      armazem.alterar((v) => ({ ...v, tamanho: i + 1 }));
      await vi.advanceTimersByTimeAsync(2);
    }
    expect(existsSync(arquivo)).toBe(false);
    await vi.advanceTimersByTimeAsync(500);
    await armazem.descarregar();
    expect(chamadas.renomear).toBe(1);
    expect(lerJson()).toMatchObject({ tamanho: 50 });
  });

  it('alterar seguido de descarregar deixa o valor em disco', async () => {
    const armazem = criar();
    await armazem.ler();
    armazem.alterar((v) => ({ ...v, nome: 'agora' }));
    await armazem.descarregar();
    expect(lerJson()).toMatchObject({ versaoEsquema: 1, nome: 'agora' });
  });

  it('EBUSY na renomeação: nova tentativa e, passando, grava sem avisar a falha', async () => {
    let n = 0;
    const { disco, chamadas } = discoComDefeitos({
      renomear: () => {
        if ((n += 1) === 1) throw codigo('EBUSY');
      },
    });
    const falhas: string[] = [];
    const armazem = criar({ disco });
    armazem.aoFalharGravacao((m) => falhas.push(m));
    await armazem.ler();
    armazem.alterar((v) => ({ ...v, nome: 'ok' }));
    await armazem.descarregar();
    expect(chamadas.renomear).toBe(2);
    expect(falhas).toEqual([]);
    expect(lerJson()).toMatchObject({ nome: 'ok' });
  });

  it('EBUSY em todas as tentativas: 3 tentativas e aoFalharGravacao chamado uma vez com o código do contrato', async () => {
    const { disco, chamadas } = discoComDefeitos({
      renomear: () => {
        throw codigo('EBUSY');
      },
    });
    const falhas: string[] = [];
    const armazem = criar({ disco });
    armazem.aoFalharGravacao((m) => falhas.push(m));
    await armazem.ler();
    armazem.alterar((v) => ({ ...v, nome: 'x' }));
    await armazem.descarregar();
    expect(chamadas.renomear).toBe(3);
    expect(falhas).toEqual(['EM_USO']);
  });

  it('EPERM persistente vira ACESSO_NEGADO', async () => {
    const { disco } = discoComDefeitos({
      renomear: () => {
        throw codigo('EPERM');
      },
    });
    const falhas: string[] = [];
    const armazem = criar({ disco });
    armazem.aoFalharGravacao((m) => falhas.push(m));
    await armazem.ler();
    armazem.alterar((v) => v);
    await armazem.descarregar();
    expect(falhas).toEqual(['ACESSO_NEGADO']);
  });

  it('queda entre escrever o temporário e renomear deixa o arquivo anterior íntegro', async () => {
    gravar({ versaoEsquema: 1, nome: 'antes', tamanho: 5 });
    const antes = readFileSync(arquivo, 'utf8');
    const { disco } = discoComDefeitos({
      renomear: (_de, para) => {
        if (para === arquivo) throw codigo('QUEDA');
      },
    });
    const armazem = criar({ disco });
    await armazem.ler();
    armazem.alterar((v) => ({ ...v, nome: 'depois' }));
    await armazem.descarregar();
    expect(readFileSync(arquivo, 'utf8')).toBe(antes);
    // Uma nova leitura (outro processo) ainda acha o arquivo anterior, mesmo com o temporário abandonado.
    const r = await criar().ler();
    expect(r.valor.nome).toBe('antes');
    expect(r.aviso).toBeUndefined();
  });

  it('cria a pasta que falta ao gravar', async () => {
    arquivo = join(pasta, 'a', 'b', 'dados.json');
    const armazem = criar();
    await armazem.ler();
    armazem.alterar((v) => ({ ...v, nome: 'fundo' }));
    await armazem.descarregar();
    expect(lerJson()).toMatchObject({ nome: 'fundo' });
  });
});
