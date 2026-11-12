import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { Armazem } from '../../../src/principal/dados/armazem';

// CA-C.16: antes de migrar fica uma cópia da versão anterior; a build antiga, ao achar dados de versão mais nova, carrega
// a cópia da versão que conhece e não grava por cima dos dados novos. Cada "build" é um Armazem com a sua versão.
const V1 = z.looseObject({ versaoEsquema: z.number().int(), titulo: z.string() });
const V2 = z.looseObject({ versaoEsquema: z.number().int(), titulo: z.string(), subtitulo: z.string() });
const migracoes = { 1: (antigo: unknown) => ({ ...(antigo as object), subtitulo: 'novo' }) };
const imediato = () => Promise.resolve();

let pasta: string;
let arquivo: string;
beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), 'mimic-ca-c16-'));
  arquivo = join(pasta, 'dados.json');
});
afterEach(() => rmSync(pasta, { recursive: true, force: true }));

const hash = (caminho: string) => createHash('sha256').update(readFileSync(caminho)).digest('hex');
const buildV1 = () => new Armazem(arquivo, V1, { versaoEsquema: 1, titulo: '' }, 1, {}, { esperar: imediato });
const buildV2 = () => new Armazem(arquivo, V2, { versaoEsquema: 2, titulo: '', subtitulo: '' }, 2, migracoes, { esperar: imediato });

describe('CA-C.16', () => {
  it('antes de migrar para a versão nova fica uma cópia da anterior, igual ao original', async () => {
    const original = '{\n  "versaoEsquema": 1,\n  "titulo": "meu"\n}\n';
    writeFileSync(arquivo, original);
    const r = await buildV2().ler();
    expect(r.valor).toMatchObject({ versaoEsquema: 2, titulo: 'meu', subtitulo: 'novo' });
    expect(readFileSync(join(pasta, 'dados.v1.json'), 'utf8')).toBe(original);
    expect(JSON.parse(readFileSync(arquivo, 'utf8'))).toMatchObject({ versaoEsquema: 2, subtitulo: 'novo' });
  });

  it('a build antiga carrega a cópia da versão que conhece e não toca o arquivo da versão nova', async () => {
    writeFileSync(arquivo, JSON.stringify({ versaoEsquema: 1, titulo: 'meu' }));
    const nova = buildV2();
    await nova.ler();
    nova.alterar((v) => ({ ...v, titulo: 'editado na nova' }));
    await nova.descarregar();
    const hashDosDadosNovos = hash(arquivo);

    const antiga = buildV1();
    const r = await antiga.ler();
    expect(r.aviso).toBe('versao-mais-nova');
    expect(r.valor).toMatchObject({ versaoEsquema: 1, titulo: 'meu' });
    antiga.alterar((v) => ({ ...v, titulo: 'a antiga não pode gravar' }));
    await antiga.descarregar();
    expect(hash(arquivo)).toBe(hashDosDadosNovos);
  });
});
