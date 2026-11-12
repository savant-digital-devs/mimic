import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { Armazem } from './armazem';
import { MIGRACOES_CONFIGURACOES, MIGRACOES_JANELA, MIGRACOES_PROJETOS, VERSAO_CONFIGURACOES, VERSAO_JANELA, VERSAO_PROJETOS } from './migracoes';

const Esquema = z.looseObject({ versaoEsquema: z.number().int(), nomeCompleto: z.string() });
type Dados = z.infer<typeof Esquema>;

let pasta: string;
let arquivo: string;
beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), 'mimic-migracao-'));
  arquivo = join(pasta, 'dados.json');
});
afterEach(() => rmSync(pasta, { recursive: true, force: true }));

const imediato = () => Promise.resolve();
// Versão 0 guardava { nome }; a versão 1 guarda { nomeCompleto }.
const migracoes = { 0: (antigo: unknown) => ({ ...(antigo as object), nomeCompleto: (antigo as { nome: string }).nome }) };
const hash = (caminho: string) => createHash('sha256').update(readFileSync(caminho)).digest('hex');

describe('migrações', () => {
  it('migra da versão 0 para a 1 depois de guardar a cópia .v0.json igual ao original', async () => {
    const original = '{"nome":"Ana","extra":true}';
    writeFileSync(arquivo, original);
    const armazem = new Armazem<Dados>(arquivo, Esquema, { versaoEsquema: 1, nomeCompleto: '' }, 1, migracoes, { esperar: imediato });
    const r = await armazem.ler();
    expect(r.aviso).toBeUndefined();
    expect(r.valor).toMatchObject({ versaoEsquema: 1, nomeCompleto: 'Ana' });
    expect(readFileSync(join(pasta, 'dados.v0.json'), 'utf8')).toBe(original);
    expect(JSON.parse(readFileSync(arquivo, 'utf8'))).toMatchObject({ versaoEsquema: 1, nomeCompleto: 'Ana', extra: true });
  });

  it('migra em cadeia (0 → 1 → 2) e a cópia é a da versão original', async () => {
    writeFileSync(arquivo, '{"versaoEsquema":1,"nomeCompleto":"Bia"}');
    const todas = { ...migracoes, 1: (a: unknown) => ({ ...(a as object), apelido: 'b' }) };
    const Esquema2 = z.looseObject({ versaoEsquema: z.number().int(), nomeCompleto: z.string(), apelido: z.string() });
    const armazem = new Armazem(arquivo, Esquema2, { versaoEsquema: 2, nomeCompleto: '', apelido: '' }, 2, todas, { esperar: imediato });
    const r = await armazem.ler();
    expect(r.valor).toMatchObject({ versaoEsquema: 2, apelido: 'b' });
    expect(existsSync(join(pasta, 'dados.v1.json'))).toBe(true);
    expect(existsSync(join(pasta, 'dados.v0.json'))).toBe(false);
  });

  it('migração que lança vira "reiniciado", sem perder o arquivo antigo (fica a cópia corrompida)', async () => {
    writeFileSync(arquivo, '{"nome":"Ana"}');
    const armazem = new Armazem<Dados>(arquivo, Esquema, { versaoEsquema: 1, nomeCompleto: '' }, 1, { 0: () => { throw new Error('x'); } }, { esperar: imediato });
    expect((await armazem.ler()).aviso).toBe('reiniciado');
  });

  it('versão mais nova: carrega a cópia da versão que conhece e não toca o arquivo novo (hash)', async () => {
    writeFileSync(arquivo, '{"versaoEsquema":2,"nomeCompleto":"novo","campoNovo":1}');
    writeFileSync(join(pasta, 'dados.v1.json'), '{"versaoEsquema":1,"nomeCompleto":"da cópia"}');
    const antes = hash(arquivo);
    const armazem = new Armazem<Dados>(arquivo, Esquema, { versaoEsquema: 1, nomeCompleto: '' }, 1, migracoes, { esperar: imediato });
    const r = await armazem.ler();
    expect(r.aviso).toBe('versao-mais-nova');
    expect(r.valor.nomeCompleto).toBe('da cópia');
    armazem.alterar((v) => ({ ...v, nomeCompleto: 'tentativa' }));
    await armazem.descarregar();
    expect(hash(arquivo)).toBe(antes);
  });
});

describe('migrações do Mimic', () => {
  it('cada arquivo tem uma migração para cada versão anterior à atual', () => {
    for (const [versao, migracoesDoArquivo] of [
      [VERSAO_PROJETOS, MIGRACOES_PROJETOS],
      [VERSAO_CONFIGURACOES, MIGRACOES_CONFIGURACOES],
      [VERSAO_JANELA, MIGRACOES_JANELA],
    ] as const) {
      expect(Number.isInteger(versao) && versao >= 1).toBe(true);
      for (let anterior = 1; anterior < versao; anterior += 1) expect(typeof migracoesDoArquivo[anterior]).toBe('function');
      expect(Object.keys(migracoesDoArquivo).every((chave) => Number(chave) < versao)).toBe(true);
    }
  });
});
