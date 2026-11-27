import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { pastaTemporaria } from '../../../testes/apoio/temporaria';
import { INTERFACE_PADRAO } from '../../compartilhado/projetos/interface-do-projeto';
import { Armazem, discoReal, type DiscoDoArmazem, type OpcoesDoArmazem } from './armazem';
import { EsquemaProjetos, ProjetosPadrao, type Projetos } from './esquemas';
import { MIGRACOES_PROJETOS, VERSAO_PROJETOS } from './migracoes';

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
  pasta = pastaTemporaria('mimic-armazem-');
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

function criar(opcoes: OpcoesDoArmazem<Dados> = {}, migracoes: Record<number, (a: unknown) => unknown> = {}, versao = 1) {
  return new Armazem<Dados>(arquivo, Esquema, PADRAO, versao, migracoes, { esperar: sempreImediato, ...opcoes });
}
const gravar = (conteudo: unknown, caminho = arquivo) => writeFileSync(caminho, typeof conteudo === 'string' ? conteudo : JSON.stringify(conteudo));
const lerJson = (caminho = arquivo) => JSON.parse(readFileSync(caminho, 'utf8')) as Record<string, unknown>;

describe('leitura', () => {
  it('arquivo ausente devolve o padrão, sem aviso e sem criar arquivo', async () => {
    const r = await criar().ler();
    expect(r).toEqual({ valor: PADRAO, descartados: [] });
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
    expect(r).toEqual({ valor: PADRAO, aviso: 'reiniciado', descartados: [] });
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
    expect(r).toEqual({ valor: PADRAO, aviso: 'ilegivel', motivo: 'EM_USO', descartados: [] });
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

  it('cópia .corrompido que não foi gravada: a leitura leva o código da cópia como motivo, sem falha de gravação avisada (D-138 (5))', async () => {
    const lixo = 'isto nao e json';
    gravar(lixo);
    const { disco } = discoComDefeitos({
      renomear: (_de, para) => {
        if (para.includes('corrompido')) throw codigo('EBUSY');
      },
    });
    const falhas: string[] = [];
    const armazem = criar({ disco });
    armazem.aoFalharGravacao((m) => falhas.push(m));
    const r = await armazem.ler();
    expect(r).toMatchObject({ aviso: 'reiniciado', motivo: 'EM_USO' });
    armazem.alterar((v) => ({ ...v, nome: 'novo' }));
    await armazem.descarregar();
    expect(readFileSync(arquivo, 'utf8')).toBe(lixo);
    // O aviso é o de dados ilegíveis, dado pela partida; a falha de gravação não aparece junto (o armazém fica bloqueado).
    expect(falhas).toEqual([]);
  });

  it('reiniciado com a cópia .corrompido gravada não leva motivo', async () => {
    gravar('isto nao e json');
    const r = await criar().ler();
    expect(r.aviso).toBe('reiniciado');
    expect(r.motivo).toBeUndefined();
  });

  it('migração sem conseguir gravar a cópia .v<N>: avisa a falha de gravação e não toca o original', async () => {
    const original = JSON.stringify({ versaoEsquema: 1, nome: 'velho', tamanho: 4 });
    gravar(original);
    const { disco } = discoComDefeitos({
      renomear: (_de, para) => {
        if (para.endsWith('.v1.json')) throw codigo('EPERM');
      },
    });
    const falhas: string[] = [];
    const armazem = criar({ disco }, { 1: (a: unknown) => a }, 2);
    armazem.aoFalharGravacao((m) => falhas.push(m));
    await armazem.ler();
    expect(falhas).toEqual(['ACESSO_NEGADO']);
    armazem.alterar((v) => ({ ...v, nome: 'novo' }));
    await armazem.descarregar();
    expect(readFileSync(arquivo, 'utf8')).toBe(original);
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
    expect(r).toEqual({ valor: PADRAO, aviso: 'ilegivel', motivo: code === 'EBUSY' ? 'EM_USO' : 'ACESSO_NEGADO', descartados: [] });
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
    expect(r).toEqual({ valor: PADRAO, aviso: 'versao-mais-nova', descartados: [] });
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

  it('aoGravar avisa cada gravação boa do arquivo (não a do .bak nem a das cópias), inclusive depois de uma falha', async () => {
    let falhar = true;
    const { disco } = discoComDefeitos({
      renomear: (_de, para) => {
        if (falhar && para === arquivo) throw codigo('EBUSY');
      },
    });
    const eventos: string[] = [];
    const armazem = criar({ disco });
    armazem.aoFalharGravacao((m) => eventos.push(`falha ${m}`));
    armazem.aoGravar(() => eventos.push('gravou'));
    await armazem.ler();
    armazem.alterar((v) => ({ ...v, nome: 'x' }));
    await armazem.descarregar();
    falhar = false;
    armazem.alterar((v) => ({ ...v, nome: 'y' }));
    await armazem.descarregar();
    expect(eventos).toEqual(['falha EM_USO', 'gravou']);
    expect(lerJson()).toMatchObject({ nome: 'y' });
  });

  it('ouvinte de aoGravar que lança não muda a gravação', async () => {
    const armazem = criar();
    armazem.aoGravar(() => {
      throw new Error('ouvinte com defeito');
    });
    await armazem.ler();
    armazem.alterar((v) => ({ ...v, nome: 'z' }));
    await expect(armazem.descarregar()).resolves.toBeUndefined();
    expect(lerJson()).toMatchObject({ nome: 'z' });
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

describe('temPendente (D-140 (b), C2)', () => {
  it('false no início, true depois de alterar, false depois de descarregar bom, true depois de gravação que falha e false com o armazém bloqueado', async () => {
    let falhar = false;
    const { disco } = discoComDefeitos({
      renomear: (_de, para) => {
        if (falhar && para === arquivo) throw codigo('EPERM');
      },
    });
    const armazem = criar({ disco });
    await armazem.ler();
    expect(armazem.temPendente).toBe(false);
    armazem.alterar((v) => ({ ...v, nome: 'a' }));
    expect(armazem.temPendente).toBe(true);
    await armazem.descarregar();
    expect(armazem.temPendente).toBe(false);
    falhar = true;
    armazem.alterar((v) => ({ ...v, nome: 'b' }));
    await armazem.descarregar();
    expect(armazem.temPendente).toBe(true);
    falhar = false;
    await armazem.descarregar();
    expect(armazem.temPendente).toBe(false);

    // Versão mais nova: o armazém bloqueia e nunca grava, então nada fica pendente.
    gravar({ versaoEsquema: 2, nome: 'futuro', tamanho: 5 });
    const bloqueado = criar();
    await bloqueado.ler();
    bloqueado.alterar((v) => ({ ...v, nome: 'c' }));
    expect(bloqueado.temPendente).toBe(false);
    await bloqueado.descarregar();
  });

  it('alterar durante uma gravação em curso deixa temPendente true depois dela, e a gravação seguinte leva a mudança', async () => {
    let soltar: (() => void) | undefined;
    const presa = new Promise<void>((r) => (soltar = r));
    let segurar = true;
    const disco: DiscoDoArmazem = {
      ...discoReal,
      async renomear(de, para) {
        if (segurar && para === arquivo) {
          segurar = false;
          await presa;
        }
        return discoReal.renomear(de, para);
      },
    };
    const armazem = criar({ disco });
    await armazem.ler();
    armazem.alterar((v) => ({ ...v, nome: 'primeira' }));
    const gravacao = armazem.descarregar();
    // Deixa a gravação chegar à renomeação presa.
    await vi.waitFor(() => expect(segurar).toBe(false), { timeout: 2000, interval: 1 });
    expect(segurar).toBe(false);
    armazem.alterar((v) => ({ ...v, nome: 'segunda' }));
    soltar!();
    await gravacao;
    expect(armazem.temPendente).toBe(true);
    expect(lerJson()).toMatchObject({ nome: 'primeira' });
    await armazem.descarregar();
    expect(armazem.temPendente).toBe(false);
    expect(lerJson()).toMatchObject({ nome: 'segunda' });
  });
});

describe('campos descartados', () => {
  const pastaDe = (n: number) => ({ id: `f${n}`, caminho: `C:\\codigo\\p${n}`, ultimaChave: null });
  const projetoDe = (n: number, cor: unknown = `c${n}`) => ({ id: `p${n}`, nomeExibicao: `P${n}`, cor, aberto: true, interface: INTERFACE_PADRAO, pastas: [pastaDe(n)], config: {} });
  const projetosArmazem = () => new Armazem<Projetos>(arquivo, EsquemaProjetos, ProjetosPadrao, VERSAO_PROJETOS, MIGRACOES_PROJETOS, { esperar: sempreImediato });

  it('dado limpo devolve descartados vazio', async () => {
    gravar({ versaoEsquema: VERSAO_PROJETOS, projetoAtivoId: 'p1', projetos: [projetoDe(1), projetoDe(2)] });
    const r = await projetosArmazem().ler();
    expect(r.aviso).toBeUndefined();
    expect(r.descartados).toEqual([]);
  });

  it('cor inválida no segundo projeto devolve ["projetos[1].cor"]', async () => {
    gravar({ versaoEsquema: VERSAO_PROJETOS, projetoAtivoId: 'p1', projetos: [projetoDe(1), projetoDe(2, 'red;background:url(x)')] });
    const r = await projetosArmazem().ler();
    expect(r.descartados).toEqual(['projetos[1].cor']);
    expect(r.valor.projetos[1]).toMatchObject({ id: 'p2', cor: null });
  });

  it('campo ausente que o esquema preenche com o padrão não conta como descartado', async () => {
    const antigo: Record<string, unknown> = { ...projetoDe(1), pastas: [{ id: 'f1', caminho: 'C:\\codigo\\p1' }] };
    delete antigo.aberto;
    delete antigo.interface;
    gravar({ versaoEsquema: VERSAO_PROJETOS, projetoAtivoId: null, projetos: [antigo] });
    const r = await projetosArmazem().ler();
    expect(r.descartados).toEqual([]);
    expect(r.valor.projetos[0]).toMatchObject({ aberto: true, interface: INTERFACE_PADRAO, pastas: [pastaDe(1)] });
  });

  it('elemento de lista tirado aparece pelo índice lido, e os seguintes não são acusados', async () => {
    gravar({
      versaoEsquema: VERSAO_PROJETOS,
      projetoAtivoId: null,
      projetos: [projetoDe(1), { ...projetoDe(2), id: '../fora' }, projetoDe(3), { ...projetoDe(4), pastas: [{ id: 'f9', caminho: 'C:\\' }, pastaDe(4)] }],
    });
    const r = await projetosArmazem().ler();
    expect(r.descartados).toEqual(['projetos[1]', 'projetos[3].pastas[0]']);
    expect(r.valor.projetos.map((p) => p.id)).toEqual(['p1', 'p3', 'p4']);
  });

  it('elemento tirado com o mesmo id do seguinte: acusa o tirado, não o que ficou', async () => {
    gravar({ versaoEsquema: VERSAO_PROJETOS, projetoAtivoId: null, projetos: [{ ...projetoDe(1), pastas: [{ id: 'f1', caminho: 'relativo' }, pastaDe(1)] }] });
    expect((await projetosArmazem().ler()).descartados).toEqual(['projetos[0].pastas[0]']);
  });

  it('campos aninhados e de primeiro nível: cada caminho uma vez, sem o valor', async () => {
    gravar({
      versaoEsquema: VERSAO_PROJETOS,
      projetoAtivoId: '../x',
      projetos: [{ ...projetoDe(1), interface: { visao: 'x', arvore: { editor: true, terminal: 'sim', dividir: false }, divisoria: 3 } }],
    });
    const r = await projetosArmazem().ler();
    expect(r.descartados).toEqual(['projetoAtivoId', 'projetos[0].interface.visao', 'projetos[0].interface.arvore.terminal', 'projetos[0].interface.divisoria']);
  });

  it('o valor descartado não aparece no resultado, no console nem em nenhum arquivo além da cópia do original', async () => {
    const marca = 'VALOR-HOSTIL-0123456789';
    const saidas = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => undefined));
    const escrita = vi.spyOn(process.stdout, 'write');
    const erro = vi.spyOn(process.stderr, 'write');
    try {
      gravar({ versaoEsquema: VERSAO_PROJETOS, projetoAtivoId: null, projetos: [projetoDe(1), projetoDe(2, marca)] });
      const r = await projetosArmazem().ler();
      expect(JSON.stringify(r.descartados)).not.toContain(marca);
      expect(JSON.stringify(r.valor)).not.toContain(marca);
      for (const saida of [...saidas, escrita, erro]) expect(JSON.stringify(saida.mock.calls)).not.toContain(marca);
      for (const nome of readdirSync(pasta)) expect(readFileSync(join(pasta, nome), 'utf8'), nome).not.toContain(marca);
    } finally {
      for (const saida of saidas) saida.mockRestore();
      escrita.mockRestore();
      erro.mockRestore();
    }
  });

  it('esquema genérico: valor inválido no primeiro nível é acusado pelo nome do campo', async () => {
    gravar({ versaoEsquema: 1, nome: 'a', tamanho: 9999 });
    expect((await criar().ler()).descartados).toEqual(['tamanho']);
  });

  it('recuperado do .bak devolve os descartados da cópia', async () => {
    gravar('');
    gravar({ versaoEsquema: 1, nome: 'bak', tamanho: -1 }, `${arquivo}.bak`);
    const r = await criar().ler();
    expect(r.aviso).toBe('recuperado');
    expect(r.descartados).toEqual(['tamanho']);
  });
});

describe('saneamento na leitura', () => {
  const sanear = (v: Dados, descartados: string[]) => (v.nome.length > 3 ? { valor: { ...v, nome: v.nome.slice(0, 3) }, descartados: [...descartados, 'nome'] } : { valor: v, descartados });

  it('aplica o saneamento antes de gravar: o arquivo e o .bak já saem saneados e o caminho entra em descartados', async () => {
    gravar({ versaoEsquema: 1, nome: 'comprido', tamanho: 5 });
    const r = await criar({ sanear }).ler();
    expect(r.valor.nome).toBe('com');
    expect(r.descartados).toEqual(['nome']);
    expect(lerJson()).toMatchObject({ nome: 'com' });
    expect(lerJson(`${arquivo}.bak`)).toMatchObject({ nome: 'com' });
  });

  it('dado que o saneamento não muda é lido sem regravar', async () => {
    const original = JSON.stringify({ versaoEsquema: 1, nome: 'ok', tamanho: 5 });
    gravar(original);
    const r = await criar({ sanear }).ler();
    expect(r.descartados).toEqual([]);
    expect(readFileSync(arquivo, 'utf8')).toBe(original);
  });

  it('versão mais nova: saneia só na memória e não toca o arquivo', async () => {
    const original = '{"versaoEsquema":3,"nome":"futuro","tamanho":1}';
    gravar(original);
    gravar({ versaoEsquema: 1, nome: 'copia longa', tamanho: 5 }, join(pasta, 'dados.v1.json'));
    const r = await criar({ sanear }).ler();
    expect(r).toMatchObject({ aviso: 'versao-mais-nova', valor: { nome: 'cop' }, descartados: ['nome'] });
    expect(readFileSync(arquivo, 'utf8')).toBe(original);
  });
});

describe('recuperação com migração', () => {
  it('.bak de versão anterior: a cópia .v<N> do .bak é guardada antes de regravar arquivo e .bak', async () => {
    const bakAntigo = '{"versaoEsquema":1,"nome":"velho","tamanho":5}';
    gravar('');
    gravar(bakAntigo, `${arquivo}.bak`);
    const migracoes = { 1: (a: unknown) => ({ ...(a as object), nome: `${(a as { nome: string }).nome}!` }) };
    const r = await criar({}, migracoes, 2).ler();
    expect(r.aviso).toBe('recuperado');
    expect(r.valor).toMatchObject({ versaoEsquema: 2, nome: 'velho!' });
    expect(readFileSync(join(pasta, 'dados.v1.json'), 'utf8')).toBe(bakAntigo);
    expect(lerJson()).toMatchObject({ versaoEsquema: 2, nome: 'velho!' });
  });
});

describe('principal inválido e .bak de versão mais nova (CA-G.9)', () => {
  const bakNovo = '{"versaoEsquema":3,"nome":"do futuro","tamanho":2,"recursoNovo":[1]}';

  it('vira "versao-mais-nova", guarda a .corrompido do principal, bloqueia e o .bak fica intacto byte a byte, inclusive na partida seguinte', async () => {
    gravar('{"versaoEsquema":1,"nome":"x","tam');
    gravar(bakNovo, `${arquivo}.bak`);
    const armazem = criar({ agora: () => new Date('2026-11-12T10:00:00.000Z') });
    const r = await armazem.ler();
    expect(r).toEqual({ valor: PADRAO, aviso: 'versao-mais-nova', descartados: [] });
    expect(readFileSync(join(pasta, 'dados.corrompido-2026-11-12T10-00-00-000Z.json'), 'utf8')).toBe('{"versaoEsquema":1,"nome":"x","tam');
    armazem.alterar((v) => ({ ...v, nome: 'tentativa' }));
    await armazem.descarregar();
    expect(readFileSync(`${arquivo}.bak`, 'utf8')).toBe(bakNovo);
    expect(readFileSync(arquivo, 'utf8')).toBe('{"versaoEsquema":1,"nome":"x","tam');

    const segunda = await criar().ler();
    expect(segunda.aviso).toBe('versao-mais-nova');
    expect(readFileSync(`${arquivo}.bak`, 'utf8')).toBe(bakNovo);
  });

  it('com a cópia da versão conhecida (.v1), carrega dela, ainda sem gravar nada', async () => {
    gravar('');
    gravar(bakNovo, `${arquivo}.bak`);
    gravar({ versaoEsquema: 1, nome: 'da cópia', tamanho: 4 }, join(pasta, 'dados.v1.json'));
    const armazem = criar();
    const r = await armazem.ler();
    expect(r).toMatchObject({ aviso: 'versao-mais-nova', valor: { nome: 'da cópia' } });
    armazem.alterar((v) => ({ ...v, nome: 'tentativa' }));
    await armazem.descarregar();
    expect(readFileSync(`${arquivo}.bak`, 'utf8')).toBe(bakNovo);
    expect(readFileSync(arquivo, 'utf8')).toBe('');
  });
});

describe('esvaziar (R-19.8)', () => {
  const extras = () => ['dados.json.bak', 'dados.v0.json', 'dados.v1.json', 'dados.corrompido-2026-11-27T10-00-00-000Z.json'].map((nome) => join(pasta, nome));

  it('apaga o arquivo, o .bak, as cópias .v* e as .corrompido-*, e deixa em paz o que não é dele', async () => {
    gravar({ versaoEsquema: 1, nome: 'a', tamanho: 5 });
    for (const caminho of extras()) gravar({ versaoEsquema: 1, nome: 'b', tamanho: 5 }, caminho);
    gravar('de outro arquivo', join(pasta, 'outro.v1.json'));
    gravar('nome parecido', join(pasta, 'dados.json.nada'));
    const armazem = criar();
    await armazem.ler();
    await armazem.esvaziar();
    expect(readdirSync(pasta).sort()).toEqual(['dados.json.nada', 'outro.v1.json']);
  });

  it('uma gravação pendente (e uma alteração depois) não recria o arquivo', async () => {
    const armazem = criar({ atrasoMs: 50 });
    await armazem.ler();
    armazem.alterar((v) => ({ ...v, nome: 'pendente' }));
    expect(armazem.temPendente).toBe(true);
    await armazem.esvaziar();
    expect(armazem.temPendente).toBe(false);
    await new Promise((resolver) => setTimeout(resolver, 150));
    await armazem.descarregar();
    expect(existsSync(arquivo)).toBe(false);
    expect(existsSync(`${arquivo}.bak`)).toBe(false);
  });

  it('com o armazém bloqueado (versão mais nova) não toca arquivo nenhum', async () => {
    const novo = JSON.stringify({ versaoEsquema: 9, nome: 'futuro', tamanho: 5 });
    gravar(novo);
    gravar({ versaoEsquema: 1, nome: 'da cópia', tamanho: 4 }, join(pasta, 'dados.v1.json'));
    const armazem = criar();
    expect(await armazem.ler()).toMatchObject({ aviso: 'versao-mais-nova' });
    await armazem.esvaziar();
    expect(readFileSync(arquivo, 'utf8')).toBe(novo);
    expect(existsSync(join(pasta, 'dados.v1.json'))).toBe(true);
  });
});
