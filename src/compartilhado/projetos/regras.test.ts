import { describe, expect, it } from 'vitest';
import { PALETA } from '../estilo/tokens';
import { CORES_DE_PROJETO } from './cores';
import { LIMITE_DO_NOME, contarVisiveis, limparNome, nomeSeguro, proximaCor, validarNome } from './regras';

describe('cores de projeto', () => {
  it('as chaves são as da paleta', () => {
    expect([...CORES_DE_PROJETO]).toEqual(Object.keys(PALETA));
  });
});

describe('proximaCor (R-01.6)', () => {
  it('sem uso, c1', () => expect(proximaCor([])).toBe('c1'));
  it('menor chave livre', () => expect(proximaCor(['c1', 'c3'])).toBe('c2'));
  it('com as 8 em uso uma vez, c1', () => expect(proximaCor([...CORES_DE_PROJETO])).toBe('c1'));
  it('com as 8 em uso, a menos usada; empate pela menor chave', () => {
    expect(proximaCor([...CORES_DE_PROJETO, 'c1', 'c2'])).toBe('c3');
    expect(proximaCor([...CORES_DE_PROJETO, 'c1', 'c1', 'c2'])).toBe('c3');
  });
});

describe('limparNome e contarVisiveis', () => {
  it('remove controle e marcas de direção', () => {
    expect(limparNome('a\u202Eb')).toBe('ab');
    expect(limparNome('a\u2066b\u2069c\n\t\u0000d')).toBe('abcd');
  });
  it('remove tamb\u00e9m as marcas de dire\u00e7\u00e3o sem encaixe: LRM, RLM e ALM (U+200E, U+200F, U+061C)', () => {
    expect(limparNome('a\u200eb\u200fc\u061cd')).toBe('abcd');
    // Jun\u00e7\u00f5es do emoji composto (ZWJ, U+200D) n\u00e3o s\u00e3o marca de dire\u00e7\u00e3o: ficam.
    expect(limparNome('\ud83d\udc68\u200d\ud83d\udc69\u200d\ud83d\udc67')).toBe('\ud83d\udc68\u200d\ud83d\udc69\u200d\ud83d\udc67');
  });
  it('normaliza em NFC', () => expect(limparNome('a\u0303')).toBe('ã'));
  it('conta grafemas', () => {
    expect(contarVisiveis('👨‍👩‍👧')).toBe(1);
    expect(contarVisiveis('ab')).toBe(2);
    expect(contarVisiveis('')).toBe(0);
  });
});

describe('validarNome', () => {
  it('tira os espaços das pontas', () => expect(validarNome('  Loja  ')).toEqual({ ok: true, nome: 'Loja' }));
  it('vazio, só espaços e só invisível', () => {
    for (const t of ['', '   ', '\u200B', '\u202E', ' \u200B\u3000 ']) expect(validarNome(t)).toEqual({ ok: false, erro: 'vazio' });
  });
  it('40 passa, 41 é longo', () => {
    expect(LIMITE_DO_NOME).toBe(40);
    expect(validarNome('a'.repeat(40)).ok).toBe(true);
    expect(validarNome('a'.repeat(41))).toEqual({ ok: false, erro: 'longo' });
  });
  it('emoji composto conta 1 e 41 deles é longo', () => {
    expect(validarNome('👨‍👩‍👧'.repeat(40)).ok).toBe(true);
    expect(validarNome('👨‍👩‍👧'.repeat(41))).toEqual({ ok: false, erro: 'longo' });
  });
  it('NFD conta pelo grafema', () => expect(validarNome('a\u0303'.repeat(40)).ok).toBe(true));
  it('marca de direção some', () => expect(validarNome('a\u202Eb')).toEqual({ ok: true, nome: 'ab' }));
  it('HTML passa igual', () => expect(validarNome('<b>x</b>')).toEqual({ ok: true, nome: '<b>x</b>' }));
});

describe('nomeSeguro (D-109)', () => {
  it('corta em 40 grafemas', () => expect(contarVisiveis(nomeSeguro('N'.repeat(1_000_000), 'C:\\p\\loja'))).toBe(40));
  it('corta sem partir emoji composto', () => {
    const r = nomeSeguro('👨‍👩‍👧'.repeat(50), 'C:\\p\\loja');
    expect(contarVisiveis(r)).toBe(40);
    expect(r).toBe('👨‍👩‍👧'.repeat(40));
  });
  it('invisível usa o último componente da pasta', () => {
    expect(nomeSeguro('\u200B', 'C:\\p\\loja')).toBe('loja');
    expect(nomeSeguro('  ', 'C:\\p\\loja\\')).toBe('loja');
  });
  it('nada visível em lugar nenhum dá Projeto', () => {
    expect(nomeSeguro('', 'C:\\p\\\u200B')).toBe('Projeto');
    expect(nomeSeguro('', '')).toBe('Projeto');
  });
  it('mantém nome bom, só aparado', () => expect(nomeSeguro('  Loja ', 'C:\\x')).toBe('Loja'));
});
