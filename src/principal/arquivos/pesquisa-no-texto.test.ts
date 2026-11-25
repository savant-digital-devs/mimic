import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { criarJuncao } from '../../../testes/apoio/disco-windows';
import { criarCasador } from '../../compartilhado/pesquisa/ocorrencias';
import { pesquisarNoTexto } from './pesquisa-no-texto';

let base = '';
let raiz = '';

const casador = (consulta: string, opcoes = { maiusculas: false, palavraInteira: false }): RegExp => {
  const achado = criarCasador(consulta, opcoes);
  if (achado === null) throw new Error('consulta sem casador');
  return achado;
};

const escrever = (relativo: string, conteudo: string | Buffer): string => {
  writeFileSync(join(raiz, relativo), conteudo);
  return relativo;
};

beforeEach(() => {
  base = realpathSync.native(mkdtempSync(join(tmpdir(), 'mimic-pesquisa-')));
  raiz = join(base, 'projeto');
  mkdirSync(raiz);
});

afterEach(() => rmSync(base, { recursive: true, force: true }));

describe('pesquisarNoTexto', () => {
  it('acha a linha, a coluna e o trecho com o achado marcado', async () => {
    const arquivo = escrever('a.ts', 'const um = 1;\n  const alvo = 2;\n');
    const resultado = await pesquisarNoTexto(raiz, [arquivo], casador('alvo'));
    expect(resultado).toEqual({
      arquivos: [{ relativo: 'a.ts', total: 1, ocorrencias: [{ linha: 2, coluna: 8, trecho: 'const alvo = 2;', inicio: 6, fim: 10 }] }],
      totalDeOcorrencias: 1,
      limitado: false,
    });
  });

  it('diferenciar maiúsculas e palavra inteira valem na leitura do disco', async () => {
    const arquivo = escrever('a.txt', 'Casa casa casas');
    expect((await pesquisarNoTexto(raiz, [arquivo], casador('casa'))).totalDeOcorrencias).toBe(3);
    expect((await pesquisarNoTexto(raiz, [arquivo], casador('casa', { maiusculas: true, palavraInteira: false }))).totalDeOcorrencias).toBe(2);
    expect((await pesquisarNoTexto(raiz, [arquivo], casador('casa', { maiusculas: true, palavraInteira: true }))).totalDeOcorrencias).toBe(1);
  });

  it('a consulta é literal: ponto e parênteses não viram expressão', async () => {
    const arquivo = escrever('a.txt', 'f(x) abc a.c');
    expect((await pesquisarNoTexto(raiz, [arquivo], casador('a.c'))).totalDeOcorrencias).toBe(1);
    expect((await pesquisarNoTexto(raiz, [arquivo], casador('f(x)'))).totalDeOcorrencias).toBe(1);
    expect((await pesquisarNoTexto(raiz, [arquivo], casador('.*'))).totalDeOcorrencias).toBe(0);
  });

  it('pula arquivo binário (byte nulo nos primeiros KiB) e o acima do tamanho limite', async () => {
    const binario = escrever('b.bin', Buffer.concat([Buffer.from('alvo'), Buffer.from([0]), Buffer.from('alvo')]));
    const grande = escrever('grande.txt', `alvo${'x'.repeat(2_000)}`);
    const texto = escrever('texto.txt', 'alvo');
    const resultado = await pesquisarNoTexto(raiz, [binario, grande, texto], casador('alvo'), { limites: { tamanhoDoArquivo: 1_000 } });
    expect(resultado.arquivos.map((a) => a.relativo)).toEqual(['texto.txt']);
    expect(resultado.limitado).toBe(false);
  });

  it('o byte nulo depois dos primeiros KiB não conta como binário', async () => {
    const arquivo = escrever('longo.txt', Buffer.concat([Buffer.from('alvo'), Buffer.alloc(9_000, 0x61), Buffer.from([0])]));
    expect((await pesquisarNoTexto(raiz, [arquivo], casador('alvo'))).totalDeOcorrencias).toBe(1);
  });

  it('arquivo que não existe é pulado sem derrubar a pesquisa', async () => {
    const existente = escrever('a.txt', 'alvo');
    const resultado = await pesquisarNoTexto(raiz, ['sumiu.txt', existente], casador('alvo'));
    expect(resultado.arquivos.map((a) => a.relativo)).toEqual(['a.txt']);
  });

  it('não lê o que uma junção aponta para fora do projeto', async () => {
    const fora = join(base, 'fora');
    mkdirSync(fora);
    writeFileSync(join(fora, 'segredo.txt'), 'alvo');
    criarJuncao(join(raiz, 'atalho'), fora);
    const resultado = await pesquisarNoTexto(raiz, ['atalho\\segredo.txt'], casador('alvo'));
    expect(resultado).toEqual({ arquivos: [], totalDeOcorrencias: 0, limitado: false });
  });

  it('teto de arquivos com ocorrência: guarda os primeiros e marca limitado', async () => {
    const arquivos = ['1.txt', '2.txt', '3.txt', '4.txt'].map((nome) => escrever(nome, 'alvo'));
    const resultado = await pesquisarNoTexto(raiz, arquivos, casador('alvo'), { limites: { arquivosComOcorrencia: 2 } });
    expect(resultado.arquivos.map((a) => a.relativo)).toEqual(['1.txt', '2.txt']);
    expect(resultado.limitado).toBe(true);
  });

  it('teto de ocorrências: o último arquivo é cortado, o total dele continua inteiro e vem limitado', async () => {
    const um = escrever('1.txt', 'alvo\nalvo\nalvo');
    const dois = escrever('2.txt', 'alvo\nalvo\nalvo');
    const resultado = await pesquisarNoTexto(raiz, [um, dois], casador('alvo'), { limites: { ocorrencias: 4 } });
    expect(resultado.totalDeOcorrencias).toBe(4);
    expect(resultado.arquivos.map((a) => [a.relativo, a.total, a.ocorrencias.length])).toEqual([
      ['1.txt', 3, 3],
      ['2.txt', 3, 1],
    ]);
    expect(resultado.limitado).toBe(true);
  });

  it('teto por arquivo: guarda as primeiras e conta todas', async () => {
    const arquivo = escrever('a.txt', 'alvo\n'.repeat(7));
    const resultado = await pesquisarNoTexto(raiz, [arquivo], casador('alvo'), { limites: { ocorrenciasPorArquivo: 3 } });
    expect(resultado.arquivos[0]).toMatchObject({ total: 7 });
    expect(resultado.arquivos[0]?.ocorrencias).toHaveLength(3);
    expect(resultado.limitado).toBe(true);
  });

  it('prazo estourado: devolve o que já achou e marca limitado', async () => {
    const arquivos = Array.from({ length: 40 }, (_, i) => escrever(`f${i}.txt`, 'alvo'));
    let agora = 0;
    const resultado = await pesquisarNoTexto(raiz, arquivos, casador('alvo'), {
      limites: { prazoMs: 100 },
      agora: () => {
        const valor = agora;
        agora += 60;
        return valor;
      },
    });
    expect(resultado.limitado).toBe(true);
    expect(resultado.arquivos.length).toBeGreaterThan(0);
    expect(resultado.arquivos.length).toBeLessThan(40);
  });

  it('cancelada, para antes de ler e devolve o que tinha', async () => {
    const arquivos = Array.from({ length: 40 }, (_, i) => escrever(`f${i}.txt`, 'alvo'));
    let lotes = 0;
    const resultado = await pesquisarNoTexto(raiz, arquivos, casador('alvo'), { continuar: () => ++lotes <= 1 });
    expect(resultado.limitado).toBe(true);
    expect(resultado.arquivos).toHaveLength(16);
  });

  it('sem nenhum arquivo, volta vazio', async () => {
    expect(await pesquisarNoTexto(raiz, [], casador('alvo'))).toEqual({ arquivos: [], totalDeOcorrencias: 0, limitado: false });
  });
});
